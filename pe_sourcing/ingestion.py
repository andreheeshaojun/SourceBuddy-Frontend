"""
Ingestion orchestrator.

Pipeline per company:
  1. fetch profile → upsert companies
  2. fetch officers → upsert officers
  3. fetch PSCs → upsert pscs
  4. fetch charges → upsert charges
  5. fetch insolvency → flag on company
  6. fetch filing history (accounts, last 5 years)
     → for each filing:
        a. determine if group/consolidated
        b. download iXBRL (fallback to PDF)
        c. parse with ixbrl_parser → upsert financials
        d. extract narrative sections → upsert narratives
  7. run dedup on batch

Idempotent: skips companies updated within INGESTION_SKIP_WITHIN_DAYS.
"""

import asyncio
import json
import logging
import os
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from ch_client import ch_client
from config import CFG
from db import (
    AsyncSessionLocal,
    Charge,
    Company,
    Filing,
    FilingFormat,
    Financial,
    IngestionJob,
    JobStatus,
    JobType,
    Narrative,
    NarrativeSectionType,
    Officer,
    PdfExtractionLog,
    PSC,
    TagAudit,
)
from dedup import run_dedup
import financial_computations
from ixbrl_parser import _derive_fields, parse_ixbrl_file
from pdf_parser import parse_pdf_with_llm

logger = logging.getLogger(__name__)

# Substrings indicating group/consolidated accounts (case-insensitive)
GROUP_FILING_MARKERS = [
    "group of companies' accounts",
    "group accounts",
    "consolidated accounts",
    "group company accounts",
    "accounts with directors' report and auditors' report (group)",
    "accounts with a directors' report (group)",
    "full accounts (group)",
    "medium company accounts (group)",
    "small company accounts (group)",
    "abbreviated accounts (group)",
    "micro-entity accounts (group)",
    "welsh group of companies' accounts",
]

NARRATIVE_SECTIONS = {
    "strategic report": NarrativeSectionType.strategic_report,
    "directors' report": NarrativeSectionType.directors_report,
    "principal activities": NarrativeSectionType.principal_activities,
    "auditor": NarrativeSectionType.auditor_report,
    "notes to": NarrativeSectionType.notes,
}


def _is_group_filing(description: str) -> bool:
    desc_lower = description.lower()
    return any(marker in desc_lower for marker in GROUP_FILING_MARKERS)


def _parse_date(raw: str | None) -> date | None:
    if not raw:
        return None
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y-%m"):
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return None


# ─── Profile ingestion ────────────────────────────────────────────────────────

async def _upsert_company(session: AsyncSession, profile: dict) -> Company:
    number = profile.get("company_number", "")
    result = await session.execute(select(Company).where(Company.company_number == number))
    company = result.scalar_one_or_none()

    sic_codes = []
    for code in profile.get("sic_codes", []):
        sic_codes.append({"code": code, "description": None, "raw": code})

    addr = profile.get("registered_office_address", {})
    address_json = {
        "address_line_1": addr.get("address_line_1"),
        "address_line_2": addr.get("address_line_2"),
        "locality": addr.get("locality"),
        "region": addr.get("region"),
        "postal_code": addr.get("postal_code"),
        "country": addr.get("country"),
    }

    if company is None:
        company = Company(
            company_number=number,
            company_name=profile.get("company_name"),
            company_status=profile.get("company_status"),
            company_type=profile.get("type"),
            date_of_creation=_parse_date(profile.get("date_of_creation")),
            sic_codes=sic_codes,
            registered_address=address_json,
            region=addr.get("region") or addr.get("locality"),
            is_subsidiary=False,
            updated_at=datetime.utcnow(),
        )
        session.add(company)
    else:
        company.company_name = profile.get("company_name")
        company.company_status = profile.get("company_status")
        company.company_type = profile.get("type")
        company.date_of_creation = _parse_date(profile.get("date_of_creation"))
        company.sic_codes = sic_codes
        company.registered_address = address_json
        company.region = addr.get("region") or addr.get("locality")
        company.updated_at = datetime.utcnow()

    await session.flush()
    return company


async def _upsert_officers(session: AsyncSession, company: Company, data: dict):
    items = data.get("items", [])
    for item in items:
        links = item.get("links", {})
        officer_id = links.get("officer", {}).get("appointments", "")
        if not officer_id:
            officer_id = item.get("name", "") + str(item.get("appointed_on", ""))

        result = await session.execute(
            select(Officer).where(
                Officer.company_id == company.id,
                Officer.officer_id == officer_id,
            )
        )
        officer = result.scalar_one_or_none()
        dob = item.get("date_of_birth", {})

        if officer is None:
            officer = Officer(
                company_id=company.id,
                officer_id=officer_id,
                name=item.get("name"),
                role=item.get("officer_role"),
                appointed_on=_parse_date(item.get("appointed_on")),
                resigned_on=_parse_date(item.get("resigned_on")),
                nationality=item.get("nationality"),
                occupation=item.get("occupation"),
                dob_month=dob.get("month"),
                dob_year=dob.get("year"),
            )
            session.add(officer)
        else:
            officer.resigned_on = _parse_date(item.get("resigned_on"))


async def _upsert_pscs(session: AsyncSession, company: Company, data: dict):
    items = data.get("items", [])
    for item in items:
        psc_id = item.get("links", {}).get("self", "") or item.get("name", "")

        result = await session.execute(
            select(PSC).where(PSC.company_id == company.id, PSC.psc_id == psc_id)
        )
        psc = result.scalar_one_or_none()

        # Ownership band from natures_of_control
        natures = item.get("natures_of_control", [])
        ownership_band = None
        for nc in natures:
            if "ownership-of-shares" in nc or "voting-rights" in nc:
                ownership_band = nc

        # For corporate PSCs, try to extract parent company number
        parent_number = item.get("identification", {}).get("registration_number")
        if parent_number and item.get("kind") == "corporate-entity-person-with-significant-control":
            if not company.parent_company_number:
                company.parent_company_number = parent_number
                company.is_subsidiary = True

        if psc is None:
            psc = PSC(
                company_id=company.id,
                psc_id=psc_id,
                name=item.get("name"),
                kind=item.get("kind"),
                natures_of_control=natures,
                ownership_band=ownership_band,
                notified_on=_parse_date(item.get("notified_on")),
            )
            session.add(psc)


async def _upsert_charges(session: AsyncSession, company: Company, data: dict):
    items = data.get("items", [])
    for item in items:
        charge_code = item.get("charge_code") or item.get("charge_number", "")

        result = await session.execute(
            select(Charge).where(
                Charge.company_id == company.id,
                Charge.charge_code == str(charge_code),
            )
        )
        charge = result.scalar_one_or_none()

        if charge is None:
            charge = Charge(
                company_id=company.id,
                charge_code=str(charge_code),
                status=item.get("status"),
                lender=item.get("particulars", {}).get("description"),
                created_on=_parse_date(item.get("created_on")),
                delivered_on=_parse_date(item.get("delivered_on")),
                description=item.get("particulars", {}).get("type"),
            )
            session.add(charge)


async def _flag_insolvency(company: Company, data: dict | None):
    if data and data.get("cases"):
        company.company_status = "insolvent"


# ─── Filing + financial ingestion ─────────────────────────────────────────────

def _select_filings_for_period(filings: list[dict]) -> list[dict]:
    """
    For each period_end_date, prefer group/consolidated filing over standalone.
    Returns deduplicated list of filings to download.
    """
    cutoff = date.today() - timedelta(days=365 * CFG.FILING_LOOKBACK_YEARS)

    # Filter to within lookback window
    qualified = []
    for f in filings:
        filing_date = _parse_date(f.get("date"))
        if filing_date and filing_date < cutoff:
            continue
        qualified.append(f)

    # Group by period_of_report (end date)
    by_period: dict[str, list[dict]] = {}
    for f in qualified:
        period_key = f.get("description_values", {}).get("period_end_on") or f.get("date", "")
        by_period.setdefault(period_key, []).append(f)

    selected = []
    for period_key, period_filings in by_period.items():
        group_filings = [f for f in period_filings if _is_group_filing(f.get("description", ""))]
        if group_filings:
            selected.append(group_filings[0])
        else:
            if period_filings:
                selected.append(period_filings[0])

    return selected


async def _download_and_store_filing(
    company: Company,
    filing: dict,
    session: AsyncSession,
    semaphore: asyncio.Semaphore,
) -> Filing | None:
    doc_meta_link = filing.get("links", {}).get("document_metadata")
    if not doc_meta_link:
        return None

    filing_date = _parse_date(filing.get("date"))
    description = filing.get("description", "")
    is_group = _is_group_filing(description)

    dest_dir = Path(CFG.FILING_DOWNLOAD_DIR) / company.company_number
    dest_dir.mkdir(parents=True, exist_ok=True)

    async with semaphore:
        content = await ch_client.download_document(doc_meta_link)

    if not content:
        logger.warning("No document content for %s filing %s", company.company_number, filing_date)
        return None

    # Determine format by content sniffing
    is_ixbrl = content[:200].lstrip().startswith(b"<?xml") or b"ixbrl" in content[:500].lower()
    fmt = FilingFormat.ixbrl if is_ixbrl else FilingFormat.pdf
    ext = ".xhtml" if is_ixbrl else ".pdf"
    filename = f"{filing_date}_{filing.get('type', 'AA')}{ext}"
    file_path = dest_dir / filename

    with open(file_path, "wb") as f:
        f.write(content)

    # Upsert filing record
    result = await session.execute(
        select(Filing).where(
            Filing.company_id == company.id,
            Filing.filing_date == filing_date,
            Filing.filing_type == filing.get("type"),
        )
    )
    db_filing = result.scalar_one_or_none()
    if db_filing is None:
        db_filing = Filing(
            company_id=company.id,
            filing_type=filing.get("type"),
            filing_date=filing_date,
            description=description,
            document_url=doc_meta_link,
            local_file_path=str(file_path),
            filing_format=fmt,
        )
        session.add(db_filing)
        await session.flush()

    return db_filing


def _build_financial_row(company_id: int, filing_date, is_group: bool, v: dict) -> Financial:
    """Construct a Financial ORM object from a values dict."""
    return Financial(
        company_id=company_id,
        period_end_date=v.get("period_end_date"),
        period_start_date=v.get("period_start_date"),
        filing_date=filing_date,
        data_quality=v.get("data_quality"),
        is_consolidated=is_group,
        is_comparative=v.get("is_comparative", False),
        currency=v.get("currency"),
        extraction_source=v.get("extraction_source", "ixbrl"),
        # Income Statement
        revenue=v.get("revenue"),
        cost_of_sales=v.get("cost_of_sales"),
        gross_profit=v.get("gross_profit"),
        distribution_costs=v.get("distribution_costs"),
        admin_expenses=v.get("admin_expenses"),
        other_operating_income=v.get("other_operating_income"),
        operating_profit=v.get("operating_profit"),
        finance_income=v.get("finance_income"),
        finance_costs=v.get("finance_costs"),
        profit_before_tax=v.get("profit_before_tax"),
        tax_expense=v.get("tax_expense"),
        profit_after_tax=v.get("profit_after_tax"),
        exceptional_items=v.get("exceptional_items"),
        depreciation=v.get("depreciation"),
        amortisation=v.get("amortisation"),
        employee_costs=v.get("employee_costs"),
        dividends=v.get("dividends"),
        # Balance Sheet: Non-current assets
        intangible_assets=v.get("intangible_assets"),
        goodwill=v.get("goodwill"),
        tangible_fixed_assets=v.get("tangible_fixed_assets"),
        right_of_use_assets=v.get("right_of_use_assets"),
        investment_properties=v.get("investment_properties"),
        investments_fixed=v.get("investments_fixed"),
        total_fixed_assets=v.get("total_fixed_assets"),
        # Balance Sheet: Current assets
        inventories=v.get("inventories"),
        trade_receivables=v.get("trade_receivables"),
        other_receivables=v.get("other_receivables"),
        cash=v.get("cash"),
        short_term_investments=v.get("short_term_investments"),
        total_current_assets=v.get("total_current_assets"),
        # Balance Sheet: Totals
        total_assets=v.get("total_assets"),
        # Balance Sheet: Current liabilities
        trade_payables=v.get("trade_payables"),
        other_payables=v.get("other_payables"),
        accruals_deferred_income=v.get("accruals_deferred_income"),
        short_term_borrowings=v.get("short_term_borrowings"),
        current_tax_liability=v.get("current_tax_liability"),
        total_current_liabilities=v.get("total_current_liabilities"),
        # Balance Sheet: Non-current liabilities
        long_term_borrowings=v.get("long_term_borrowings"),
        lease_liabilities_noncurrent=v.get("lease_liabilities_noncurrent"),
        provisions=v.get("provisions"),
        pension_obligations=v.get("pension_obligations"),
        deferred_tax=v.get("deferred_tax"),
        total_noncurrent_liabilities=v.get("total_noncurrent_liabilities"),
        # Balance Sheet: Equity
        total_liabilities=v.get("total_liabilities"),
        net_assets=v.get("net_assets"),
        share_capital=v.get("share_capital"),
        share_premium=v.get("share_premium"),
        retained_earnings=v.get("retained_earnings"),
        other_reserves=v.get("other_reserves"),
        total_equity=v.get("total_equity"),
        minority_interest=v.get("minority_interest"),
        # Cash Flow
        cash_from_operations=v.get("cash_from_operations"),
        tax_paid=v.get("tax_paid"),
        net_cash_operating=v.get("net_cash_operating"),
        capex_ppe=v.get("capex_ppe"),
        capex_intangibles=v.get("capex_intangibles"),
        proceeds_disposal_ppe=v.get("proceeds_disposal_ppe"),
        acquisitions=v.get("acquisitions"),
        investment_income_received=v.get("investment_income_received"),
        net_cash_investing=v.get("net_cash_investing"),
        proceeds_borrowings=v.get("proceeds_borrowings"),
        repayment_borrowings=v.get("repayment_borrowings"),
        dividends_paid_cf=v.get("dividends_paid_cf"),
        lease_payments=v.get("lease_payments"),
        net_cash_financing=v.get("net_cash_financing"),
        net_change_cash=v.get("net_change_cash"),
        opening_cash=v.get("opening_cash"),
        closing_cash=v.get("closing_cash"),
        # Supplementary
        employee_count=v.get("employee_count"),
        director_remuneration=v.get("director_remuneration"),
        audit_fees=v.get("audit_fees"),
        # Derived
        gross_margin_pct=v.get("gross_margin_pct"),
        operating_margin_pct=v.get("operating_margin_pct"),
        net_margin_pct=v.get("net_margin_pct"),
        ebitda=v.get("ebitda"),
        ebitda_margin=v.get("ebitda_margin"),
        total_capex=v.get("total_capex"),
        fcf=v.get("fcf"),
        net_debt=v.get("net_debt"),
        current_ratio=v.get("current_ratio"),
    )


async def _ingest_financials(
    company: Company,
    db_filing: Filing,
    is_group: bool,
    session: AsyncSession,
):
    if db_filing.filing_format == FilingFormat.pdf:
        await _ingest_pdf_financials(company, db_filing, is_group, session)
        return

    parse_result = parse_ixbrl_file(
        db_filing.local_file_path,
        company.company_number,
        db_filing.filing_date,
    )

    # Log unmatched tags
    for tag in parse_result.unmatched_tags:
        audit = TagAudit(
            company_number=company.company_number,
            filing_date=db_filing.filing_date,
            raw_tag_name=tag,
            mapped_to_field=None,
            context_period=None,
        )
        session.add(audit)

    for period in parse_result.periods:
        result = await session.execute(
            select(Financial).where(
                Financial.company_id == company.id,
                Financial.period_end_date == period.period_end_date,
                Financial.is_consolidated == is_group,
            )
        )
        fin = result.scalar_one_or_none()

        v = {**period.values, "period_end_date": period.period_end_date,
             "period_start_date": period.period_start_date, "extraction_source": "ixbrl"}
        if fin is None:
            fin = _build_financial_row(company.id, db_filing.filing_date, is_group, v)
            audit_entries = financial_computations.compute(
                fin, company.company_number, db_filing.filing_date
            )
            for ae in audit_entries:
                session.add(TagAudit(**ae))
            session.add(fin)
        else:
            # Only overwrite comparative rows with dedicated filing data
            if fin.is_comparative and not period.values.get("is_comparative"):
                fin.revenue = period.values.get("revenue") or fin.revenue
                fin.is_comparative = False
                fin.extraction_source = "ixbrl"
                audit_entries = financial_computations.compute(
                    fin, company.company_number, db_filing.filing_date
                )
                for ae in audit_entries:
                    session.add(TagAudit(**ae))


async def _ingest_pdf_financials(
    company: Company,
    db_filing: Filing,
    is_group: bool,
    session: AsyncSession,
):
    """Extract financials from a PDF filing via LLM and upsert to DB."""
    success = False
    detected_unit = None
    warnings = []
    error_message = None

    try:
        pdf_data = parse_pdf_with_llm(
            db_filing.local_file_path,
            company.company_number,
            db_filing.filing_date,
        )

        if pdf_data is None:
            error_message = "parse_pdf_with_llm returned None"
        else:
            detected_unit = pdf_data.get("unit")
            warnings = pdf_data.get("validation_warnings", [])
            period_end = pdf_data.get("period_end_date")

            result = await session.execute(
                select(Financial).where(
                    Financial.company_id == company.id,
                    Financial.period_end_date == period_end,
                    Financial.is_consolidated == is_group,
                )
            )
            fin = result.scalar_one_or_none()

            if fin is not None and fin.extraction_source == "ixbrl":
                # iXBRL data takes priority — never overwrite with PDF extraction
                logger.info(
                    "Skipping PDF upsert for %s period %s: iXBRL data already present",
                    company.company_number, period_end,
                )
                success = True
            else:
                derived = _derive_fields(pdf_data)
                pdf_data.update(derived)
                pdf_data.setdefault("is_comparative", False)

                if fin is None:
                    fin = _build_financial_row(
                        company.id, db_filing.filing_date, is_group, pdf_data
                    )
                    session.add(fin)
                else:
                    # Overwrite existing pdf_llm row
                    for attr, val in pdf_data.items():
                        if hasattr(fin, attr) and attr not in ("id", "company_id"):
                            setattr(fin, attr, val)

                audit_entries = financial_computations.compute(
                    fin, company.company_number, db_filing.filing_date
                )
                for ae in audit_entries:
                    session.add(TagAudit(**ae))

                success = True

    except Exception as exc:
        error_message = str(exc)
        logger.error(
            "PDF financial ingestion failed for %s: %s",
            company.company_number, exc, exc_info=True,
        )

    log_entry = PdfExtractionLog(
        company_number=company.company_number,
        filing_date=db_filing.filing_date,
        attempted_at=datetime.utcnow(),
        success=success,
        detected_unit=detected_unit,
        validation_warnings=warnings or None,
        error_message=error_message,
    )
    session.add(log_entry)


async def _extract_narratives(
    company: Company,
    db_filing: Filing,
    session: AsyncSession,
):
    """
    Very basic narrative extraction from iXBRL: find tagged non-numeric facts
    and section them by keyword matching on element names.
    """
    if not db_filing.local_file_path or db_filing.filing_format == FilingFormat.pdf:
        return

    path = Path(db_filing.local_file_path)
    if not path.exists():
        return

    try:
        from bs4 import BeautifulSoup

        with open(path, "rb") as f:
            soup = BeautifulSoup(f, "lxml")

        # Extract ix:nonNumeric elements
        for tag in soup.find_all(True):
            tag_name = tag.name or ""
            if "nonnumeric" not in tag_name.lower():
                continue

            name_attr = tag.get("name", "").lower()
            text = tag.get_text(separator=" ", strip=True)
            if not text or len(text) < 50:
                continue

            section_type = None
            for keyword, stype in NARRATIVE_SECTIONS.items():
                if keyword in name_attr:
                    section_type = stype
                    break

            if section_type is None:
                continue

            narrative = Narrative(
                company_id=company.id,
                filing_date=db_filing.filing_date,
                section_type=section_type,
                text_content=text[:50000],  # cap size
            )
            session.add(narrative)

    except Exception as exc:
        logger.debug("Narrative extraction failed for %s: %s", db_filing.local_file_path, exc)


# ─── Main pipeline ─────────────────────────────────────────────────────────────

async def ingest_company(company_number: str, semaphore: asyncio.Semaphore) -> bool:
    """Ingest a single company. Returns True on success."""
    async with AsyncSessionLocal() as session:
        try:
            # Check recency — skip if updated within threshold
            result = await session.execute(
                select(Company).where(Company.company_number == company_number)
            )
            existing = result.scalar_one_or_none()
            if existing and existing.updated_at:
                age = datetime.utcnow() - existing.updated_at
                if age.days < CFG.INGESTION_SKIP_WITHIN_DAYS:
                    logger.debug("Skipping %s (updated %d days ago)", company_number, age.days)
                    return True

            # 1. Profile
            profile = await ch_client.get_company(company_number)
            if not profile:
                logger.warning("Company not found: %s", company_number)
                return False

            company = await _upsert_company(session, profile)

            # 2. Officers (paginated)
            start = 0
            while True:
                officers_data = await ch_client.get_officers(company_number, start_index=start)
                await _upsert_officers(session, company, officers_data)
                total = officers_data.get("total_results", 0)
                start += len(officers_data.get("items", []))
                if start >= total or not officers_data.get("items"):
                    break

            # 3. PSCs (paginated)
            start = 0
            while True:
                pscs_data = await ch_client.get_pscs(company_number, start_index=start)
                await _upsert_pscs(session, company, pscs_data)
                total = pscs_data.get("total_results", 0)
                start += len(pscs_data.get("items", []))
                if start >= total or not pscs_data.get("items"):
                    break

            # 4. Charges (paginated)
            start = 0
            while True:
                charges_data = await ch_client.get_charges(company_number, start_index=start)
                await _upsert_charges(session, company, charges_data)
                total = charges_data.get("total_results", 0)
                start += len(charges_data.get("items", []))
                if start >= total or not charges_data.get("items"):
                    break

            # 5. Insolvency
            insolvency_data = await ch_client.get_insolvency(company_number)
            await _flag_insolvency(company, insolvency_data)

            # 6. Filing history
            all_filings = []
            start = 0
            while True:
                history = await ch_client.get_filing_history(company_number, start_index=start)
                items = history.get("items", [])
                all_filings.extend(items)
                total = history.get("total_count", 0)
                start += len(items)
                if start >= total or not items:
                    break

            selected_filings = _select_filings_for_period(all_filings)

            for filing in selected_filings:
                is_group = _is_group_filing(filing.get("description", ""))
                db_filing = await _download_and_store_filing(company, filing, session, semaphore)
                if db_filing:
                    await _ingest_financials(company, db_filing, is_group, session)
                    await _extract_narratives(company, db_filing, session)

            # Flush so cross-period query sees all newly written Financial rows
            await session.flush()
            await financial_computations.compute_cross_period(company.id, session)
            await session.commit()
            return True

        except Exception as exc:
            await session.rollback()
            logger.error("Failed to ingest %s: %s", company_number, exc, exc_info=True)
            return False


async def run_ingestion_job(
    job: IngestionJob,
    company_numbers: list[str],
    session: AsyncSession,
):
    semaphore = asyncio.Semaphore(CFG.MAX_CONCURRENT_DOWNLOADS)
    job.status = JobStatus.running
    job.started_at = datetime.utcnow()
    job.total_companies = len(company_numbers)
    await session.commit()

    errors = []
    processed = 0
    failed = 0

    # 7. Dedup runs after all companies in batch are ingested
    company_ids = []

    tasks = [ingest_company(num, semaphore) for num in company_numbers]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    for num, result in zip(company_numbers, results):
        if isinstance(result, Exception) or result is False:
            failed += 1
            errors.append({"company": num, "error": str(result)})
        else:
            processed += 1

    # Dedup batch
    async with AsyncSessionLocal() as dedup_session:
        numbers_stmt = select(Company.id).where(Company.company_number.in_(company_numbers))
        id_result = await dedup_session.execute(numbers_stmt)
        ids = [row[0] for row in id_result.fetchall()]
        await run_dedup(dedup_session, company_ids=ids)

    job.status = JobStatus.completed if not errors else JobStatus.failed
    job.processed_count = processed
    job.failed_count = failed
    job.completed_at = datetime.utcnow()
    job.error_log = errors[:100]  # cap stored errors
    await session.commit()

    logger.info(
        "Job %d complete: %d processed, %d failed", job.id, processed, failed
    )
