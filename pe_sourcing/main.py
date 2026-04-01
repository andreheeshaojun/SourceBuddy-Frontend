"""
FastAPI application + CLI entry point.

Endpoints:
  POST /ingest/search           — trigger search-based ingestion
  POST /ingest/bulk             — trigger bulk ingestion by company numbers
  GET  /companies               — paginated company list with filters
  GET  /companies/{number}      — full company detail
  GET  /companies/{number}/financials — time-series financials with YoY growth
  GET  /companies/{number}/financials/statements — full 3-statement reconstruction
  POST /rag/query               — RAG query against company filings
  POST /chat                    — streaming chatbot (company-contextual or general)
  POST /admin/refresh-bulk-csv  — manual trigger of bulk CSV refresh
  GET  /health                  — system status

CLI:
  python main.py ingest --sic 62012 --limit 500
  python main.py ingest-bulk --csv companies.csv
  python main.py reindex-rag
  python main.py load-bulk [--test]
"""

import asyncio
import csv
import logging
import sys
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta
from typing import AsyncIterator, Optional

import typer
import uvicorn
from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import func, select, text, update as sa_update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from bulk_loader import check_and_refresh_if_needed, run_bulk_load
from ch_client import ch_client
from config import CFG
from db import (
    AsyncSessionLocal,
    Company,
    Financial,
    IngestionJob,
    JobStatus,
    JobType,
    Narrative,
    get_session,
    init_db,
)
from ingestion import run_ingestion_job
from llm import get_llm, is_loaded
from rag import rag_index
from rate_limiter import rate_limiter

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s — %(message)s")
logger = logging.getLogger(__name__)

cli = typer.Typer(name="pe_sourcing")


# ─── Lifespan ─────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    # Load RAG index from disk if available
    rag_index.load()
    # Schedule weekly bulk CSV refresh
    asyncio.create_task(_weekly_refresh_task())
    yield
    await ch_client.close()


async def _weekly_refresh_task():
    """Runs every Monday at 03:00."""
    while True:
        now = datetime.utcnow()
        # Calculate seconds until next Monday 03:00
        days_until_monday = (7 - now.weekday()) % 7
        if days_until_monday == 0 and now.hour >= 3:
            days_until_monday = 7
        target = now.replace(hour=3, minute=0, second=0, microsecond=0) + timedelta(days=days_until_monday)
        wait_seconds = (target - now).total_seconds()
        logger.info("Next bulk CSV check in %.0f seconds", wait_seconds)
        await asyncio.sleep(wait_seconds)
        try:
            result = await check_and_refresh_if_needed()
            logger.info("Weekly bulk CSV refresh: %s", result)
        except Exception as exc:
            logger.error("Weekly bulk CSV refresh failed: %s", exc)


# ─── App ──────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="PE Sourcing API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Request / Response models ────────────────────────────────────────────────

class IngestSearchRequest(BaseModel):
    sic_codes: list[str] = []
    status_filter: str = "active"
    limit: int = 100


class IngestBulkRequest(BaseModel):
    company_numbers: list[str]


class RAGQueryRequest(BaseModel):
    company_number: str
    question: str


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    company_number: Optional[str] = None
    message: str
    history: list[ChatMessage] = []


# ─── Helpers ──────────────────────────────────────────────────────────────────

async def _create_and_run_job(
    session: AsyncSession,
    job_type: JobType,
    parameters: dict,
    company_numbers: list[str],
):
    job = IngestionJob(
        job_type=job_type,
        parameters=parameters,
        status=JobStatus.pending,
    )
    session.add(job)
    await session.commit()
    await session.refresh(job)
    asyncio.create_task(run_ingestion_job(job, company_numbers, session))


def _compute_yoy(financials: list[Financial]) -> list[dict]:
    """Sort by period_end_date, compute revenue YoY growth."""
    sorted_fins = sorted(
        [f for f in financials if f.period_end_date],
        key=lambda f: f.period_end_date,
    )
    result = []
    for i, fin in enumerate(sorted_fins):
        yoy = None
        if i > 0:
            prev = sorted_fins[i - 1]
            if fin.revenue is not None and prev.revenue and prev.revenue != 0:
                yoy = (fin.revenue - prev.revenue) / abs(prev.revenue)
        result.append({
            "period_end_date": fin.period_end_date,
            "period_start_date": fin.period_start_date,
            "filing_date": fin.filing_date,
            "is_consolidated": fin.is_consolidated,
            "is_comparative": fin.is_comparative,
            "data_quality": fin.data_quality,
            "revenue": fin.revenue,
            "cost_of_sales": fin.cost_of_sales,
            "gross_profit": fin.gross_profit,
            "operating_profit": fin.operating_profit,
            "profit_after_tax": fin.profit_after_tax,
            "depreciation": fin.depreciation,
            "amortisation": fin.amortisation,
            "total_assets": fin.total_assets,
            "total_liabilities": fin.total_liabilities,
            "net_assets": fin.net_assets,
            "total_fixed_assets": fin.total_fixed_assets,
            "total_current_assets": fin.total_current_assets,
            "cash": fin.cash,
            "employee_count": fin.employee_count,
            "gross_margin_pct": fin.gross_margin_pct,
            "operating_margin_pct": fin.operating_margin_pct,
            "net_margin_pct": fin.net_margin_pct,
            "ebitda": fin.ebitda,
            "ebitda_margin": fin.ebitda_margin,
            "net_debt": fin.net_debt,
            "revenue_yoy_growth": yoy,
        })
    return result


# ── Statement map: section → ordered field list ───────────────────────────────

_STATEMENT_MAP: dict[str, list[str]] = {
    "income_statement": [
        "revenue", "cost_of_sales", "gross_profit", "distribution_costs",
        "admin_expenses", "other_operating_income", "operating_profit",
        "finance_income", "finance_costs", "profit_before_tax",
        "tax_expense", "profit_after_tax", "exceptional_items",
        "depreciation", "amortisation", "employee_costs", "dividends",
    ],
    "balance_sheet.non_current_assets": [
        "intangible_assets", "goodwill", "tangible_fixed_assets",
        "right_of_use_assets", "investment_properties", "investments_fixed",
    ],
    "balance_sheet.current_assets": [
        "inventories", "trade_receivables", "other_receivables",
        "cash", "short_term_investments",
    ],
    "balance_sheet.current_liabilities": [
        "trade_payables", "other_payables", "accruals_deferred_income",
        "short_term_borrowings", "current_tax_liability",
    ],
    "balance_sheet.non_current_liabilities": [
        "long_term_borrowings", "lease_liabilities_noncurrent", "provisions",
        "pension_obligations", "deferred_tax",
    ],
    "balance_sheet.equity": [
        "share_capital", "share_premium", "retained_earnings",
        "other_reserves", "minority_interest",
    ],
    "cash_flow_statement": [
        "cash_from_operations", "tax_paid", "net_cash_operating",
        "capex_ppe", "capex_intangibles", "proceeds_disposal_ppe",
        "acquisitions", "investment_income_received", "net_cash_investing",
        "proceeds_borrowings", "repayment_borrowings", "dividends_paid_cf",
        "lease_payments", "net_cash_financing",
        "net_change_cash", "opening_cash", "closing_cash",
    ],
    "derived_metrics": [
        "gross_margin_pct", "operating_margin_pct", "net_margin_pct",
        "ebitda", "ebitda_margin", "total_capex", "fcf",
        "net_debt", "current_ratio",
    ],
    "supplementary": [
        "employee_count", "director_remuneration", "audit_fees",
    ],
}

# Section totals: section_path → db column name
_SECTION_TOTALS: dict[str, str] = {
    "balance_sheet.non_current_assets": "total_fixed_assets",
    "balance_sheet.current_assets": "total_current_assets",
    "balance_sheet.current_liabilities": "total_current_liabilities",
    "balance_sheet.non_current_liabilities": "total_noncurrent_liabilities",
    "balance_sheet.equity": "total_equity",
}


def _build_statements_response(company: Company, fin: Financial) -> dict:
    def g(field: str):
        return getattr(fin, field, None)

    response: dict = {
        "company_number": company.company_number,
        "company_name": company.company_name,
        "period_end_date": fin.period_end_date,
        "period_start_date": fin.period_start_date,
        "is_consolidated": fin.is_consolidated,
        "data_quality": fin.data_quality,
        "currency": fin.currency or "GBP",
    }

    for section_path, fields in _STATEMENT_MAP.items():
        sec_data = {f: g(f) for f in fields}
        if section_path in _SECTION_TOTALS:
            sec_data["total"] = g(_SECTION_TOTALS[section_path])

        parts = section_path.split(".", 1)
        if len(parts) == 1:
            response[parts[0]] = sec_data
        else:
            if parts[0] not in response:
                response[parts[0]] = {}
            response[parts[0]][parts[1]] = sec_data

    # Top-level balance sheet scalars
    response["balance_sheet"]["total_assets"] = g("total_assets")
    response["balance_sheet"]["total_liabilities"] = g("total_liabilities")
    response["balance_sheet"]["net_assets"] = g("net_assets")

    return response


# ─── Endpoints ────────────────────────────────────────────────────────────────

@app.post("/ingest/search", status_code=202)
async def ingest_search(
    req: IngestSearchRequest,
    background_tasks: BackgroundTasks,
    session: AsyncSession = Depends(get_session),
):
    company_numbers = []
    for sic in req.sic_codes:
        start = 0
        collected = 0
        while collected < req.limit:
            data = await ch_client.search_companies(
                query=f"SIC:{sic}",
                start_index=start,
                items_per_page=min(100, req.limit - collected),
            )
            items = data.get("items", [])
            if not items:
                break
            for item in items:
                num = item.get("company_number")
                if num:
                    company_numbers.append(num)
                    collected += 1
            start += len(items)
            if start >= data.get("total_results", 0):
                break

    company_numbers = list(dict.fromkeys(company_numbers))[: req.limit]
    background_tasks.add_task(
        _create_and_run_job,
        session,
        JobType.search,
        req.model_dump(),
        company_numbers,
    )
    return {"status": "queued", "company_count": len(company_numbers)}


@app.post("/ingest/bulk", status_code=202)
async def ingest_bulk(
    req: IngestBulkRequest,
    background_tasks: BackgroundTasks,
    session: AsyncSession = Depends(get_session),
):
    background_tasks.add_task(
        _create_and_run_job,
        session,
        JobType.bulk,
        {"company_numbers": req.company_numbers},
        req.company_numbers,
    )
    return {"status": "queued", "company_count": len(req.company_numbers)}


@app.get("/companies")
async def list_companies(
    sic: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    include_subsidiaries: bool = Query(False),
    data_quality: Optional[str] = Query(None),
    revenue_min: Optional[float] = Query(None),
    revenue_max: Optional[float] = Query(None),
    employee_min: Optional[float] = Query(None),
    employee_max: Optional[float] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    session: AsyncSession = Depends(get_session),
):
    query = select(Company)

    if not include_subsidiaries:
        query = query.where(Company.is_subsidiary == False)
    if region:
        query = query.where(Company.region.ilike(f"%{region}%"))
    if status:
        query = query.where(Company.company_status == status)
    if sic:
        query = query.where(Company.sic_codes.cast(text("text")).ilike(f"%{sic}%"))

    # Financial filters — join to most recent non-comparative financial
    if any(v is not None for v in [data_quality, revenue_min, revenue_max, employee_min, employee_max]):
        query = query.join(Financial, Financial.company_id == Company.id).where(
            Financial.is_comparative == False
        )
        if data_quality:
            query = query.where(Financial.data_quality == data_quality)
        if revenue_min is not None:
            query = query.where(Financial.revenue >= revenue_min)
        if revenue_max is not None:
            query = query.where(Financial.revenue <= revenue_max)
        if employee_min is not None:
            query = query.where(Financial.employee_count >= employee_min)
        if employee_max is not None:
            query = query.where(Financial.employee_count <= employee_max)

    total_result = await session.execute(select(func.count()).select_from(query.subquery()))
    total = total_result.scalar() or 0

    query = query.offset((page - 1) * page_size).limit(page_size)
    result = await session.execute(query)
    companies = result.scalars().all()

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "results": [
            {
                "company_number": c.company_number,
                "company_name": c.company_name,
                "company_status": c.company_status,
                "company_type": c.company_type,
                "region": c.region,
                "is_subsidiary": c.is_subsidiary,
                "sic_codes": c.sic_codes,
                "date_of_creation": c.date_of_creation,
            }
            for c in companies
        ],
    }


@app.get("/companies/{number}")
async def get_company(number: str, session: AsyncSession = Depends(get_session)):
    result = await session.execute(
        select(Company)
        .where(Company.company_number == number)
        .options(
            selectinload(Company.officers),
            selectinload(Company.pscs),
            selectinload(Company.financials),
            selectinload(Company.charges),
            selectinload(Company.filings),
            selectinload(Company.narratives),
        )
    )
    company = result.scalar_one_or_none()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")

    return {
        "company_number": company.company_number,
        "company_name": company.company_name,
        "company_status": company.company_status,
        "company_type": company.company_type,
        "date_of_creation": company.date_of_creation,
        "sic_codes": company.sic_codes,
        "registered_address": company.registered_address,
        "region": company.region,
        "is_subsidiary": company.is_subsidiary,
        "parent_company_number": company.parent_company_number,
        "dedup_group_id": company.dedup_group_id,
        "officers": [
            {
                "name": o.name,
                "role": o.role,
                "appointed_on": o.appointed_on,
                "resigned_on": o.resigned_on,
                "nationality": o.nationality,
                "occupation": o.occupation,
            }
            for o in company.officers
        ],
        "pscs": [
            {
                "name": p.name,
                "kind": p.kind,
                "natures_of_control": p.natures_of_control,
                "ownership_band": p.ownership_band,
                "notified_on": p.notified_on,
            }
            for p in company.pscs
        ],
        "financials": _compute_yoy(company.financials),
        "charges": [
            {
                "charge_code": c.charge_code,
                "status": c.status,
                "lender": c.lender,
                "created_on": c.created_on,
            }
            for c in company.charges
        ],
        "filings": [
            {
                "filing_type": f.filing_type,
                "filing_date": f.filing_date,
                "description": f.description,
                "filing_format": f.filing_format,
            }
            for f in company.filings
        ],
    }


@app.get("/companies/{number}/financials")
async def get_financials(number: str, session: AsyncSession = Depends(get_session)):
    result = await session.execute(
        select(Company).where(Company.company_number == number)
        .options(selectinload(Company.financials))
    )
    company = result.scalar_one_or_none()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")

    return {"company_number": number, "financials": _compute_yoy(company.financials)}


@app.get("/companies/{number}/financials/statements")
async def get_financial_statements(
    number: str,
    year: Optional[int] = Query(None, description="Filter to a specific year (YYYY)"),
    years: Optional[str] = Query(None, description="Pass 'all' to return all periods"),
    consolidated: Optional[bool] = Query(None, description="True=consolidated only, False=standalone only"),
    session: AsyncSession = Depends(get_session),
):
    co_result = await session.execute(
        select(Company).where(Company.company_number == number)
    )
    company = co_result.scalar_one_or_none()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")

    q = (
        select(Financial)
        .where(
            Financial.company_id == company.id,
            Financial.is_comparative == False,
        )
        .order_by(Financial.period_end_date.desc())
    )

    if consolidated is True:
        q = q.where(Financial.is_consolidated == True)
    elif consolidated is False:
        q = q.where(Financial.is_consolidated == False)

    if year is not None:
        q = q.where(func.extract("year", Financial.period_end_date) == year)

    fin_result = await session.execute(q)
    financials = list(fin_result.scalars().all())

    # If consolidated preference not specified, prefer consolidated rows if any exist
    if consolidated is None and financials:
        consolidated_rows = [f for f in financials if f.is_consolidated]
        if consolidated_rows:
            financials = consolidated_rows

    if not financials:
        raise HTTPException(status_code=404, detail="No financial data found for this company")

    if years == "all":
        return [_build_statements_response(company, fin) for fin in financials]

    return _build_statements_response(company, financials[0])


@app.post("/rag/query")
async def rag_query(req: RAGQueryRequest):
    result = rag_index.query(req.question, company_number=req.company_number)
    return result


@app.post("/chat")
async def chat(req: ChatRequest, session: AsyncSession = Depends(get_session)):
    system_parts = [
        "You are a Private Equity analyst assistant. You help evaluate potential acquisition targets."
    ]

    # Inject company context if provided
    if req.company_number:
        result = await session.execute(
            select(Company)
            .where(Company.company_number == req.company_number)
            .options(selectinload(Company.financials), selectinload(Company.narratives))
        )
        company = result.scalar_one_or_none()
        if company:
            fin_summary = []
            for f in sorted(
                [fin for fin in company.financials if not fin.is_comparative],
                key=lambda x: x.period_end_date or date.min,
                reverse=True,
            )[:3]:
                fin_summary.append(
                    f"Period {f.period_end_date}: revenue={f.revenue}, ebitda={f.ebitda}, "
                    f"net_assets={f.net_assets}, employees={f.employee_count}"
                )

            narrative_text = " ".join(
                n.text_content[:500]
                for n in company.narratives[:3]
                if n.text_content
            )

            system_parts.append(
                f"\nCompany: {company.company_name} ({company.company_number})\n"
                f"Status: {company.company_status}, Type: {company.company_type}\n"
                f"Recent financials:\n" + "\n".join(fin_summary) +
                (f"\n\nNarrative context: {narrative_text[:1000]}" if narrative_text else "")
            )

    system_prompt = "\n".join(system_parts)

    # Build prompt from history
    history_text = ""
    for msg in req.history[-6:]:  # last 3 turns
        role_label = "User" if msg.role == "user" else "Assistant"
        history_text += f"{role_label}: {msg.content}\n"

    full_prompt = f"[INST] {system_prompt}\n\n{history_text}User: {req.message} [/INST]"

    def generate():
        llm = get_llm()
        for token in llm(
            full_prompt,
            max_tokens=1024,
            stop=["[INST]", "</s>"],
            stream=True,
        ):
            text = token["choices"][0]["text"]
            yield text

    return StreamingResponse(generate(), media_type="text/plain")


@app.post("/admin/refresh-bulk-csv", status_code=202)
async def refresh_bulk_csv(background_tasks: BackgroundTasks):
    background_tasks.add_task(run_bulk_load, False, True)
    return {"status": "refresh_triggered"}


@app.get("/health")
async def health(session: AsyncSession = Depends(get_session)):
    # DB check
    db_ok = False
    try:
        await session.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        pass

    # FAISS stats
    faiss_vectors = len(rag_index.id_map) if rag_index.index is not None else 0

    return {
        "status": "ok",
        "db_connected": db_ok,
        "llm_loaded": is_loaded(),
        "rate_limiter_remaining": rate_limiter.remaining,
        "faiss_vectors": faiss_vectors,
    }


# ─── CLI ──────────────────────────────────────────────────────────────────────

@cli.command("ingest")
def cli_ingest(
    sic: list[str] = typer.Option(..., "--sic", help="SIC code(s) to search"),
    limit: int = typer.Option(500, "--limit"),
):
    """Ingest companies by SIC code."""
    async def _run():
        await init_db()
        async with AsyncSessionLocal() as session:
            company_numbers = []
            for s in sic:
                start = 0
                while len(company_numbers) < limit:
                    data = await ch_client.search_companies(s, start_index=start)
                    items = data.get("items", [])
                    if not items:
                        break
                    company_numbers.extend(i["company_number"] for i in items if i.get("company_number"))
                    start += len(items)
                    if start >= data.get("total_results", 0):
                        break

            company_numbers = list(dict.fromkeys(company_numbers))[:limit]
            job = IngestionJob(job_type=JobType.search, parameters={"sic": sic}, status=JobStatus.pending)
            session.add(job)
            await session.commit()
            await session.refresh(job)
            await run_ingestion_job(job, company_numbers, session)

        typer.echo(f"Ingested {len(company_numbers)} companies.")
        await ch_client.close()

    asyncio.run(_run())


@cli.command("ingest-bulk")
def cli_ingest_bulk(
    csv_file: str = typer.Option(..., "--csv", help="CSV file with company_number column"),
):
    """Ingest companies from a CSV file."""
    company_numbers = []
    with open(csv_file) as f:
        reader = csv.DictReader(f)
        for row in reader:
            num = row.get("company_number") or row.get("CompanyNumber") or next(iter(row.values()), "")
            if num:
                company_numbers.append(num.strip())

    async def _run():
        await init_db()
        async with AsyncSessionLocal() as session:
            job = IngestionJob(job_type=JobType.bulk, parameters={"csv": csv_file}, status=JobStatus.pending)
            session.add(job)
            await session.commit()
            await session.refresh(job)
            await run_ingestion_job(job, company_numbers, session)
        await ch_client.close()

    asyncio.run(_run())
    typer.echo(f"Bulk ingestion complete: {len(company_numbers)} companies.")


@cli.command("reindex-rag")
def cli_reindex_rag():
    """Rebuild the FAISS RAG index from narratives in the database."""
    async def _run():
        await init_db()
        await rag_index.build()

    asyncio.run(_run())
    typer.echo("RAG index rebuilt.")


@cli.command("load-bulk")
def cli_load_bulk(
    test: bool = typer.Option(False, "--test", help="Load only first 500 rows"),
    force: bool = typer.Option(False, "--force", help="Force reload even if up to date"),
):
    """Download and load the CH monthly bulk CSV."""
    async def _run():
        await init_db()
        summary = await run_bulk_load(test_mode=test, force=force)
        typer.echo(f"Bulk load summary: {summary}")

    asyncio.run(_run())


@cli.command("enrich")
def cli_enrich(
    limit: int = typer.Option(0, "--limit", help="Max companies to process (0 = all)"),
    force: bool = typer.Option(False, "--force", help="Re-ingest even if recently updated"),
):
    """Fetch officers, filings, and financials for companies already in the DB."""
    async def _run():
        await init_db()
        async with AsyncSessionLocal() as session:
            q = select(Company.company_number)
            if not force:
                has_financials = (
                    select(Financial.company_id)
                    .where(Financial.company_id == Company.id)
                    .correlate(Company)
                    .exists()
                )
                q = q.where(~has_financials)
            q = q.order_by(Company.company_number.asc())
            if limit > 0:
                q = q.limit(limit)

            result = await session.execute(q)
            company_numbers = [row[0] for row in result.fetchall()]

        if not company_numbers:
            typer.echo("No companies to enrich.")
            return

        typer.echo(f"Enriching {len(company_numbers)} companies...")

        async with AsyncSessionLocal() as session:
            job = IngestionJob(
                job_type=JobType.bulk,
                parameters={"source": "enrich", "force": force},
                status=JobStatus.pending,
            )
            session.add(job)
            await session.commit()
            await session.refresh(job)


            await run_ingestion_job(job, company_numbers, session)

        typer.echo(f"Enrichment complete: {len(company_numbers)} companies processed.")
        await ch_client.close()

    asyncio.run(_run())


@cli.command("serve")
def cli_serve(
    host: str = typer.Option("0.0.0.0", "--host"),
    port: int = typer.Option(8000, "--port"),
    reload: bool = typer.Option(False, "--reload"),
):
    """Start the API server."""
    uvicorn.run("main:app", host=host, port=port, reload=reload)


if __name__ == "__main__":
    if len(sys.argv) > 1:
        cli()
    else:
        uvicorn.run(app, host="0.0.0.0", port=8000)
