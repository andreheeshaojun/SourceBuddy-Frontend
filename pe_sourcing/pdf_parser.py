"""
PDF financial data extraction using pdfplumber + local LLM.

Fallback path when Companies House serves a PDF instead of iXBRL.
"""

import json
import logging
import re
from datetime import date, datetime
from pathlib import Path

logger = logging.getLogger(__name__)

# ─── Keyword sets for scoring tables ─────────────────────────────────────────

_INCOME_KW = {
    "revenue", "turnover", "cost of sales", "gross profit", "operating profit",
    "profit before tax", "profit for the year", "tax", "finance costs",
    "finance income", "administrative expenses", "distribution costs",
    "depreciation", "amortisation",
}
_BALANCE_KW = {
    "fixed assets", "current assets", "total assets", "creditors", "net assets",
    "share capital", "retained earnings", "cash at bank", "debtors", "stocks",
    "intangible assets", "tangible assets", "investments", "provisions",
    "borrowings", "net current assets", "shareholders funds", "capital and reserves",
}
_CASHFLOW_KW = {
    "cash generated from operations", "operating activities", "investing activities",
    "financing activities", "purchase of property", "proceeds from",
    "increase in cash", "decrease in cash", "dividends paid", "repayment of borrowings",
}
_ALL_KEYWORDS = _INCOME_KW | _BALANCE_KW | _CASHFLOW_KW

_UNIT_PATTERNS = [
    (re.compile(r"in\s+£['\u2019]?000", re.IGNORECASE), "thousands"),
    (re.compile(r"£['\u2019]?000", re.IGNORECASE), "thousands"),
    (re.compile(r"in\s+£\s*m(?:illions?)?(?:\b)", re.IGNORECASE), "millions"),
    (re.compile(r"in\s+millions?", re.IGNORECASE), "millions"),
    (re.compile(r"in\s+thousands?", re.IGNORECASE), "thousands"),
    (re.compile(r"£m\b", re.IGNORECASE), "millions"),
]

# All monetary fields that need unit normalisation
_MONETARY_FIELDS = {
    "revenue", "cost_of_sales", "gross_profit", "distribution_costs",
    "admin_expenses", "other_operating_income", "operating_profit",
    "finance_income", "finance_costs", "profit_before_tax", "tax_expense",
    "profit_after_tax", "exceptional_items", "depreciation", "amortisation",
    "employee_costs", "dividends",
    "intangible_assets", "goodwill", "tangible_fixed_assets", "right_of_use_assets",
    "investment_properties", "investments_fixed", "total_fixed_assets",
    "inventories", "trade_receivables", "other_receivables", "cash",
    "short_term_investments", "total_current_assets", "total_assets",
    "trade_payables", "other_payables", "accruals_deferred_income",
    "short_term_borrowings", "current_tax_liability", "total_current_liabilities",
    "long_term_borrowings", "lease_liabilities_noncurrent", "provisions",
    "pension_obligations", "deferred_tax", "total_noncurrent_liabilities",
    "total_liabilities", "net_assets", "share_capital", "share_premium",
    "retained_earnings", "other_reserves", "total_equity", "minority_interest",
    "cash_from_operations", "tax_paid", "net_cash_operating",
    "capex_ppe", "capex_intangibles", "proceeds_disposal_ppe", "acquisitions",
    "investment_income_received", "net_cash_investing", "proceeds_borrowings",
    "repayment_borrowings", "dividends_paid_cf", "lease_payments",
    "net_cash_financing", "net_change_cash", "opening_cash", "closing_cash",
    "director_remuneration", "audit_fees",
}

# All extractable output fields (monetary + non-monetary)
_ALL_FINANCIAL_FIELDS = _MONETARY_FIELDS | {"employee_count"}


# ─── Step 1: Extract tables and text ─────────────────────────────────────────

def extract_pdf_tables_and_text(file_path: str) -> dict:
    """Returns {'tables': [...], 'text': str, 'page_texts': [...]}"""
    import pdfplumber

    tables = []
    page_texts = []

    with pdfplumber.open(file_path) as pdf:
        for i, page in enumerate(pdf.pages):
            page_text = page.extract_text() or ""
            page_texts.append({"page": i, "text": page_text})

            page_tables = page.extract_tables()
            for table in page_tables:
                cleaned = []
                for row in table:
                    cleaned.append([
                        (cell.strip() if cell else "") for cell in row
                    ])
                tables.append({"page": i, "rows": cleaned})

    full_text = "\n".join(p["text"] for p in page_texts)
    return {"tables": tables, "text": full_text, "page_texts": page_texts}


# ─── Step 2: Filter financial tables ─────────────────────────────────────────

def _score_table(rows: list[list[str]]) -> int:
    text = " ".join(cell.lower() for row in rows for cell in row)
    return sum(1 for kw in _ALL_KEYWORDS if kw in text)


def _detect_unit(text: str) -> str:
    for pattern, unit in _UNIT_PATTERNS:
        if pattern.search(text):
            return unit
    return "thousands"


def _filter_financial_tables(tables: list[dict], page_texts: list[dict]) -> list[dict]:
    page_text_map = {p["page"]: p["text"] for p in page_texts}
    result = []
    for table in tables:
        score = _score_table(table["rows"])
        if score >= 3:
            page_text = page_text_map.get(table["page"], "")
            unit = _detect_unit(page_text)
            result.append({**table, "score": score, "unit": unit})
    return result


# ─── Step 3: Format for LLM ───────────────────────────────────────────────────

def format_tables_for_llm(financial_tables: list, unit_info: str) -> str:
    output = f"Currency: GBP. Unit: {unit_info}\n\n"
    for i, table in enumerate(financial_tables):
        output += f"--- TABLE {i+1} (page {table['page']}) ---\n"
        for row in table["rows"]:
            output += " | ".join(row) + "\n"
        output += "\n"

    # ~4 chars per token; cap at 3000 tokens ≈ 12000 chars
    if len(output) > 12000:
        sorted_tables = sorted(financial_tables, key=lambda t: t.get("score", 0), reverse=True)
        output = f"Currency: GBP. Unit: {unit_info}\n\n"
        for i, table in enumerate(sorted_tables):
            chunk = f"--- TABLE {i+1} (page {table['page']}) ---\n"
            for row in table["rows"]:
                chunk += " | ".join(row) + "\n"
            chunk += "\n"
            if len(output) + len(chunk) > 12000:
                break
            output += chunk

    return output


# ─── Step 3: LLM extraction ───────────────────────────────────────────────────

_SYSTEM_PROMPT = (
    "You are a financial data extraction assistant. Extract financial figures from the "
    "provided company accounts text. Return ONLY a valid JSON object with the fields listed "
    "below. Use null for any field not found in the text. All monetary values should be "
    "numbers in thousands (\u00a3\u2019000) unless the text specifies millions, in which case "
    "convert to thousands. Do not guess or estimate. Only extract values explicitly stated "
    "in the text."
)

_FULL_USER_PROMPT_TEMPLATE = """\
Extract financial data from these company accounts:

---
{filtered_pdf_text}
---

Return a JSON object with these exact keys (use null if not found):

Income statement: revenue, cost_of_sales, gross_profit, distribution_costs, admin_expenses, other_operating_income, operating_profit, finance_income, finance_costs, profit_before_tax, tax_expense, profit_after_tax, exceptional_items, depreciation, amortisation, employee_costs, dividends

Balance sheet: intangible_assets, goodwill, tangible_fixed_assets, right_of_use_assets, investment_properties, investments_fixed, total_fixed_assets, inventories, trade_receivables, other_receivables, cash, short_term_investments, total_current_assets, total_assets, trade_payables, other_payables, accruals_deferred_income, short_term_borrowings, current_tax_liability, total_current_liabilities, long_term_borrowings, lease_liabilities_noncurrent, provisions, pension_obligations, deferred_tax, total_noncurrent_liabilities, total_liabilities, net_assets, share_capital, share_premium, retained_earnings, other_reserves, total_equity, minority_interest

Cash flow: cash_from_operations, tax_paid, net_cash_operating, capex_ppe, capex_intangibles, proceeds_disposal_ppe, acquisitions, investment_income_received, net_cash_investing, proceeds_borrowings, repayment_borrowings, dividends_paid_cf, lease_payments, net_cash_financing, net_change_cash, opening_cash, closing_cash

Supplementary: employee_count, director_remuneration, audit_fees

Also include: period_end_date (as YYYY-MM-DD), period_start_date (as YYYY-MM-DD), currency (e.g. GBP), unit (e.g. thousands, millions)

Return ONLY the JSON. No explanation, no markdown, no backticks."""

_SIMPLIFIED_USER_PROMPT_TEMPLATE = """\
Extract financial data from these company accounts:

---
{filtered_pdf_text}
---

Return a JSON object with ONLY these balance sheet keys (use null if not found):
total_assets, total_liabilities, net_assets, total_equity, total_fixed_assets, total_current_assets, cash, share_capital, retained_earnings, period_end_date (YYYY-MM-DD), period_start_date (YYYY-MM-DD), currency, unit

Return ONLY the JSON. No explanation, no markdown, no backticks."""


def _call_llm(filtered_text: str, simplified: bool = False) -> str | None:
    try:
        from llm import get_llm
        llm = get_llm()
    except Exception as exc:
        logger.error("Failed to load LLM: %s", exc)
        return None

    template = _SIMPLIFIED_USER_PROMPT_TEMPLATE if simplified else _FULL_USER_PROMPT_TEMPLATE
    user_prompt = template.format(filtered_pdf_text=filtered_text)

    try:
        response = llm.create_chat_completion(
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.0,
            max_tokens=2048,
        )
        return response["choices"][0]["message"]["content"]
    except Exception as exc:
        logger.error("LLM inference failed: %s", exc)
        return None


# ─── Step 4: Parse LLM response ───────────────────────────────────────────────

def parse_llm_response(response_text: str) -> dict | None:
    cleaned = response_text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[1]
    if cleaned.endswith("```"):
        cleaned = cleaned.rsplit("```", 1)[0]
    cleaned = cleaned.strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        return None


# ─── Step 5: Normalize units ──────────────────────────────────────────────────

def _normalize_to_millions(data: dict, unit: str) -> dict:
    """Normalize all monetary values to millions £m."""
    if unit == "millions":
        return data
    if unit == "thousands":
        divisor = 1_000
    elif unit == "pounds":
        divisor = 1_000_000
    else:
        # Unknown unit — assume thousands (most common default)
        divisor = 1_000
        logger.warning("Unknown unit '%s', assuming thousands", unit)

    result = dict(data)
    for field in _MONETARY_FIELDS:
        val = result.get(field)
        if isinstance(val, (int, float)):
            result[field] = val / divisor
    return result


# ─── Step 7: Validation ───────────────────────────────────────────────────────

def _validate_financials(data: dict) -> list[str]:
    warnings = []

    def approx_eq(a, b, tol=0.05):
        if a is None or b is None:
            return True
        if b == 0:
            return abs(a) < 1
        return abs(a - b) / abs(b) <= tol

    # 1. total_assets ≈ total_liabilities + net_assets
    ta = data.get("total_assets")
    tl = data.get("total_liabilities")
    na = data.get("net_assets")
    if ta is not None and tl is not None and na is not None:
        if not approx_eq(ta, tl + na):
            warnings.append(
                f"Balance sheet check failed: total_assets={ta} != "
                f"total_liabilities={tl} + net_assets={na}"
            )

    # 2. gross_profit ≈ revenue + cost_of_sales (cost_of_sales typically negative)
    rev = data.get("revenue")
    cos = data.get("cost_of_sales")
    gp = data.get("gross_profit")
    if rev is not None and cos is not None and gp is not None:
        if not approx_eq(gp, rev + cos):
            warnings.append(
                f"P&L check failed: gross_profit={gp} != revenue={rev} + cost_of_sales={cos}"
            )

    # 3. closing_cash ≈ opening_cash + net_change_cash
    oc = data.get("opening_cash")
    nc = data.get("net_change_cash")
    cc = data.get("closing_cash")
    if oc is not None and nc is not None and cc is not None:
        if not approx_eq(cc, oc + nc):
            warnings.append(
                f"Cash flow check failed: closing_cash={cc} != opening_cash={oc} + net_change_cash={nc}"
            )

    return warnings


def _classify_data_quality(data: dict, has_warnings: bool) -> str:
    if has_warnings:
        return "pdf_unverified"
    has_pl = data.get("revenue") is not None or data.get("profit_after_tax") is not None
    has_bs = data.get("total_assets") is not None or data.get("net_assets") is not None
    has_cf = (
        data.get("net_cash_operating") is not None
        or data.get("cash_from_operations") is not None
    )
    if has_pl and has_bs and has_cf:
        return "full"
    if has_pl and has_bs:
        return "pl_and_bs"
    if has_bs:
        return "balance_sheet_only"
    return "minimal"


def _parse_date_str(val) -> date | None:
    if not val or not isinstance(val, str):
        return None
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y-%m"):
        try:
            return datetime.strptime(val, fmt).date()
        except ValueError:
            continue
    return None


# ─── Main entry point ─────────────────────────────────────────────────────────

def parse_pdf_with_llm(
    file_path: str,
    company_number: str,
    filing_date: date | None = None,
) -> dict | None:
    """
    Extract financial data from a PDF filing using pdfplumber + local LLM.

    Returns a flat dict of financial values (normalized to £m) plus metadata,
    or None if extraction fails. The caller is responsible for writing to DB
    and logging to pdf_extraction_log.
    """
    path = Path(file_path)
    if not path.exists():
        logger.warning("PDF file not found: %s", file_path)
        return None

    # Step 1: Extract text and tables
    try:
        extracted = extract_pdf_tables_and_text(file_path)
    except Exception as exc:
        logger.error("PDF text extraction failed for %s: %s", file_path, exc)
        return None

    full_text = extracted["text"]
    if len(full_text) < 100:
        logger.info(
            "PDF appears to be a scanned image (extracted text < 100 chars): %s", file_path
        )
        return None

    # Step 2: Filter to financial tables
    financial_tables = _filter_financial_tables(extracted["tables"], extracted["page_texts"])

    if financial_tables:
        unit_info = financial_tables[0]["unit"]
        filtered_text = format_tables_for_llm(financial_tables, unit_info)
    else:
        logger.info("No financial tables found in %s, falling back to raw text", file_path)
        unit_info = _detect_unit(full_text)
        filtered_text = f"Currency: GBP. Unit: {unit_info}\n\n{full_text[:12000]}"

    logger.info(
        "PDF LLM extraction starting: company=%s file=%s unit=%s",
        company_number, file_path, unit_info,
    )

    # Step 3: LLM extraction — retry once with simplified prompt
    raw_response = _call_llm(filtered_text, simplified=False)
    data = parse_llm_response(raw_response) if raw_response else None

    if data is None:
        logger.warning(
            "LLM returned invalid JSON for %s, retrying with simplified prompt", file_path
        )
        raw_response = _call_llm(filtered_text, simplified=True)
        data = parse_llm_response(raw_response) if raw_response else None

    if data is None:
        logger.error("PDF extraction failed after retry for %s", file_path)
        return None

    # Step 5: Normalize to millions
    llm_unit = data.get("unit") or unit_info
    logger.info("Normalizing unit '%s' → millions for %s", llm_unit, company_number)
    data = _normalize_to_millions(data, llm_unit)

    # Step 7: Validate
    warnings = _validate_financials(data)
    for w in warnings:
        logger.warning("Validation warning [%s]: %s", company_number, w)

    data_quality = _classify_data_quality(data, bool(warnings))

    # Build result dict with all financial fields + metadata
    result: dict = {
        "period_end_date": _parse_date_str(data.get("period_end_date")),
        "period_start_date": _parse_date_str(data.get("period_start_date")),
        "currency": data.get("currency") or "GBP",
        "unit": llm_unit,
        "data_quality": data_quality,
        "extraction_source": "pdf_llm",
        "validation_warnings": warnings,
    }
    for field in _ALL_FINANCIAL_FIELDS:
        val = data.get(field)
        if isinstance(val, (int, float)):
            result[field] = float(val)
        else:
            result[field] = None

    return result
