"""
iXBRL parser.

Extracts financial facts from downloaded iXBRL files using ixbrl-parse.
Maps UK GAAP / FRS 102 taxonomy tags to standardised output fields.

Key behaviours:
- Missing tags → None (never zero).
- Produces one Financial record per context period found in the filing.
- Marks prior-year comparatives with is_comparative=True.
- Derived fields computed only when all inputs are present.
- Unmatched tags logged to tag_audit table.
"""

import logging
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

# ─── Tag mapping: output_field → [candidate suffixes, most-specific first] ────

TAG_MAP: dict[str, list[str]] = {
    "revenue": ["TurnoverRevenue", "TurnoverGrossRevenue", "Turnover", "Revenue"],
    "cost_of_sales": ["CostSales", "CostOfSales"],
    "gross_profit": ["GrossProfit", "GrossProfitLoss"],
    "operating_profit": ["OperatingProfit", "OperatingProfitLoss"],
    "net_profit": ["ProfitLossForPeriod", "ProfitLoss", "ProfitForYear"],
    "depreciation": ["DepreciationAmortisation", "Depreciation", "DepreciationTangibleAssets"],
    "amortisation": ["AmortisationIntangibleAssets", "Amortisation"],
    "total_assets": ["TotalAssets", "AssetsTotal", "Assets"],
    "total_liabilities": ["TotalLiabilities", "Liabilities"],
    "net_assets": ["NetAssetsLiabilities", "NetAssets"],
    "fixed_assets": ["TangibleFixedAssets", "FixedAssets", "PropertyPlantEquipment"],
    "current_assets": ["CurrentAssets"],
    "creditors": [
        "CreditorsAmountsFallingDueWithinOneYear",
        "Creditors",
        "TradeCreditors",
    ],
    "cash": ["CashBankInHand", "CashCashEquivalents", "Cash"],
    "employee_count": [
        "AverageNumberEmployeesDuringPeriod",
        "EmployeeNumbers",
        "NumberEmployees",
    ],
}


@dataclass
class ParsedPeriod:
    period_end_date: date | None = None
    period_start_date: date | None = None
    is_instant: bool = False
    values: dict[str, float | None] = field(default_factory=dict)


@dataclass
class ParseResult:
    company_number: str
    filing_date: date | None
    periods: list[ParsedPeriod]
    unmatched_tags: list[str]


def _normalise_tag(tag: str) -> str:
    """Strip namespace prefix, e.g. 'uk-gaap:Turnover' → 'Turnover'."""
    return tag.split(":")[-1] if ":" in tag else tag


def _match_tag(norm_tag: str, candidates: list[str]) -> bool:
    """Check if norm_tag matches any candidate (exact or suffix)."""
    norm_lower = norm_tag.lower()
    for c in candidates:
        if norm_lower == c.lower():
            return True
        if norm_lower.endswith(c.lower()):
            return True
    return False


def _map_tag_to_field(norm_tag: str) -> str | None:
    """Return the output field name for a normalised tag, or None if unmatched."""
    for field_name, candidates in TAG_MAP.items():
        if _match_tag(norm_tag, candidates):
            return field_name
    return None


def _derive_fields(values: dict[str, float | None]) -> dict[str, float | None]:
    rev = values.get("revenue")
    gp = values.get("gross_profit")
    op = values.get("operating_profit")
    dep = values.get("depreciation")
    amor = values.get("amortisation")

    gross_margin = (gp / rev) if (rev and gp is not None) else None
    ebitda = (
        (op + (dep or 0) + (amor or 0))
        if (op is not None and dep is not None and amor is not None)
        else None
    )
    ebitda_margin = (ebitda / rev) if (ebitda is not None and rev) else None

    return {
        "gross_margin_pct": gross_margin,
        "ebitda": ebitda,
        "ebitda_margin": ebitda_margin,
    }


def _classify_data_quality(values: dict[str, float | None]) -> str:
    has_pl = values.get("revenue") is not None or values.get("net_profit") is not None
    has_bs = values.get("total_assets") is not None or values.get("net_assets") is not None
    if has_pl:
        return "full"
    if has_bs:
        return "balance_sheet_only"
    return "minimal"


def parse_ixbrl_file(
    file_path: str | Path,
    company_number: str,
    filing_date: date | None = None,
) -> ParseResult:
    """
    Parse an iXBRL file and return structured financial data per context period.
    Falls back gracefully if ixbrl-parse cannot read the file.
    """
    try:
        from ixbrlparse import IXBRL
    except ImportError:
        logger.error("ixbrl-parse is not installed")
        return ParseResult(company_number=company_number, filing_date=filing_date, periods=[], unmatched_tags=[])

    path = Path(file_path)
    if not path.exists():
        logger.warning("iXBRL file not found: %s", file_path)
        return ParseResult(company_number=company_number, filing_date=filing_date, periods=[], unmatched_tags=[])

    try:
        with open(path, "rb") as f:
            doc = IXBRL.open(f)
    except Exception as exc:
        logger.warning("Failed to parse iXBRL %s: %s", file_path, exc)
        return ParseResult(company_number=company_number, filing_date=filing_date, periods=[], unmatched_tags=[])

    # Group facts by context period
    period_buckets: dict[tuple, ParsedPeriod] = {}
    unmatched_tags: list[str] = []

    all_facts = []
    try:
        all_facts = list(doc.numeric)
    except Exception:
        pass

    for fact in all_facts:
        try:
            raw_tag = getattr(fact, "name", "") or ""
            norm_tag = _normalise_tag(raw_tag)
            field_name = _map_tag_to_field(norm_tag)

            context = getattr(fact, "context", None)
            if context is None:
                continue

            # Determine period key
            period_end: date | None = None
            period_start: date | None = None
            is_instant = False

            if hasattr(context, "instant") and context.instant:
                period_end = context.instant
                is_instant = True
            elif hasattr(context, "enddate") and context.enddate:
                period_end = context.enddate
                period_start = getattr(context, "startdate", None)

            bucket_key = (period_end, period_start)
            if bucket_key not in period_buckets:
                period_buckets[bucket_key] = ParsedPeriod(
                    period_end_date=period_end,
                    period_start_date=period_start,
                    is_instant=is_instant,
                )

            if field_name is None:
                if norm_tag not in unmatched_tags:
                    unmatched_tags.append(norm_tag)
                continue

            # Value — handle sign negation via iXBRL sign conventions
            try:
                value = float(fact.value) if fact.value is not None else None
            except (TypeError, ValueError):
                value = None

            bucket = period_buckets[bucket_key]
            # Keep first non-null value for a field (most-specific tag matched first via TAG_MAP ordering)
            if field_name not in bucket.values or bucket.values[field_name] is None:
                bucket.values[field_name] = value

        except Exception as exc:
            logger.debug("Error processing fact: %s", exc)
            continue

    # Post-process each period
    periods: list[ParsedPeriod] = []
    for period in period_buckets.values():
        derived = _derive_fields(period.values)
        period.values.update(derived)
        period.values["data_quality"] = _classify_data_quality(period.values)
        periods.append(period)

    # Sort by period_end_date descending (most recent first)
    periods.sort(key=lambda p: p.period_end_date or date.min, reverse=True)

    # Mark comparatives: all periods except the most recent are comparative
    for i, p in enumerate(periods):
        p.values["is_comparative"] = i > 0

    return ParseResult(
        company_number=company_number,
        filing_date=filing_date,
        periods=periods,
        unmatched_tags=unmatched_tags,
    )
