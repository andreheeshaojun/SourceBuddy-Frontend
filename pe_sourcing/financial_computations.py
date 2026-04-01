"""
Financial computation layer.

Process order (all applied via ``compute()``):
  1. Sign normalisation  — flip fields that violate sign conventions; log to tag_audit
  2. Gap-fills           — derive null fields algebraically; log to tag_audit
  3. Single-row derivations — compute analytical metrics
  4. Validations         — flag internal inconsistencies into validation_warnings JSONB

Cross-period metrics (YoY growth, CAGR) run separately via ``compute_cross_period()``,
which queries the DB for all non-comparative rows of a company and updates them in place.

Usage:
    audit_kwargs = financial_computations.compute(fin, company_number, filing_date)
    for kw in audit_kwargs:
        session.add(TagAudit(**kw))

    # After flushing all periods for a company:
    await financial_computations.compute_cross_period(company_id, session)
"""
from __future__ import annotations

import logging
import math
from datetime import date
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)


# ═══════════════════════════════════════════════════════════════════════════════
# Sign convention constants
# ═══════════════════════════════════════════════════════════════════════════════

_NEGATIVE_FIELDS: frozenset[str] = frozenset([
    "cost_of_sales", "distribution_costs", "admin_expenses",
    "finance_costs", "tax_expense", "depreciation", "amortisation",
    "employee_costs", "total_current_liabilities", "total_noncurrent_liabilities",
    "total_liabilities", "trade_payables", "other_payables",
    "short_term_borrowings", "long_term_borrowings",
    "lease_liabilities_noncurrent", "provisions", "pension_obligations",
    "capex_ppe", "capex_intangibles", "repayment_borrowings",
    "dividends_paid_cf", "lease_payments", "tax_paid",
])

_POSITIVE_FIELDS: frozenset[str] = frozenset([
    "revenue", "gross_profit", "total_assets", "total_current_assets",
    "total_fixed_assets", "cash", "inventories", "trade_receivables",
    "net_assets", "total_equity", "share_capital",
    "proceeds_borrowings", "proceeds_disposal_ppe",
])


# ═══════════════════════════════════════════════════════════════════════════════
# Field-access helpers (keep computation code readable)
# ═══════════════════════════════════════════════════════════════════════════════

def _g(fin: Any, field: str) -> float | None:
    return getattr(fin, field, None)


def _s(fin: Any, field: str, value: float | None) -> None:
    setattr(fin, field, value)


# ═══════════════════════════════════════════════════════════════════════════════
# Arithmetic helpers used by gap-fill and derivation rules
# ═══════════════════════════════════════════════════════════════════════════════

def _sum_required(fin: Any, *fields: str) -> float | None:
    """Return sum of all fields; None if any field is None."""
    vals = [_g(fin, f) for f in fields]
    if any(v is None for v in vals):
        return None
    return sum(vals)  # type: ignore[arg-type]


def _sum_with_optional(
    fin: Any,
    required: list[str],
    optional: list[str],
    min_optional: int = 0,
) -> float | None:
    """
    Sum required fields + any non-null optional fields.
    Returns None if any required field is None, or if the count of non-null
    optional fields is below min_optional.
    """
    req_vals = [_g(fin, f) for f in required]
    if any(v is None for v in req_vals):
        return None
    opt_vals = [_g(fin, f) for f in optional if _g(fin, f) is not None]
    if len(opt_vals) < min_optional:
        return None
    return sum(req_vals) + sum(opt_vals)  # type: ignore[arg-type]


def _sum_components(fin: Any, components: list[str], min_components: int = 2) -> float | None:
    """Sum all non-null components. Return None if fewer than min_components are present."""
    vals = [_g(fin, f) for f in components if _g(fin, f) is not None]
    if len(vals) < min_components:
        return None
    return sum(vals)  # type: ignore[arg-type]


def _safe_div(numerator: float | None, denominator: float | None) -> float | None:
    if numerator is None or denominator is None or denominator == 0:
        return None
    return numerator / denominator


# ═══════════════════════════════════════════════════════════════════════════════
# Gap-fill rule table
# ═══════════════════════════════════════════════════════════════════════════════
# Each entry has:
#   "target" — the Financial field to fill
#   "fn"     — callable(fin) -> float | None; must return None when inputs insufficient
#   "note"   — stored as raw_tag_name in TagAudit when a fill is applied

_GAP_FILLS: list[dict] = [
    # ── Income Statement ──────────────────────────────────────────────────────
    {
        "target": "gross_profit",
        "fn": lambda fin: _sum_required(fin, "revenue", "cost_of_sales"),
        "note": "gap_fill: gross_profit = revenue + cost_of_sales (cost_of_sales is negative)",
    },
    {
        "target": "revenue",
        "fn": lambda fin: (
            None
            if _g(fin, "gross_profit") is None or _g(fin, "cost_of_sales") is None
            else _g(fin, "gross_profit") - _g(fin, "cost_of_sales")
        ),
        "note": "gap_fill: revenue = gross_profit - cost_of_sales",
    },
    {
        "target": "cost_of_sales",
        "fn": lambda fin: (
            None
            if _g(fin, "gross_profit") is None or _g(fin, "revenue") is None
            else _g(fin, "gross_profit") - _g(fin, "revenue")
        ),
        "note": "gap_fill: cost_of_sales = gross_profit - revenue",
    },
    {
        "target": "operating_profit",
        # Require gross_profit + at least one opex line (costs are negative)
        "fn": lambda fin: _sum_with_optional(
            fin,
            required=["gross_profit"],
            optional=["distribution_costs", "admin_expenses", "other_operating_income"],
            min_optional=1,
        ),
        "note": "gap_fill: operating_profit = gross_profit + opex lines (min 1 opex line required)",
    },
    {
        "target": "profit_before_tax",
        # Finance items are optional; PBT = operating_profit if both are absent
        "fn": lambda fin: _sum_with_optional(
            fin,
            required=["operating_profit"],
            optional=["finance_income", "finance_costs"],
            min_optional=0,
        ),
        "note": "gap_fill: profit_before_tax = operating_profit + finance items",
    },
    {
        "target": "profit_after_tax",
        "fn": lambda fin: _sum_required(fin, "profit_before_tax", "tax_expense"),
        "note": "gap_fill: profit_after_tax = profit_before_tax + tax_expense (tax is negative)",
    },
    {
        "target": "tax_expense",
        "fn": lambda fin: (
            None
            if _g(fin, "profit_after_tax") is None or _g(fin, "profit_before_tax") is None
            else _g(fin, "profit_after_tax") - _g(fin, "profit_before_tax")
        ),
        "note": "gap_fill: tax_expense = profit_after_tax - profit_before_tax",
    },

    # ── Balance Sheet: Non-current assets ─────────────────────────────────────
    {
        "target": "total_fixed_assets",
        "fn": lambda fin: _sum_components(
            fin,
            ["intangible_assets", "goodwill", "tangible_fixed_assets",
             "right_of_use_assets", "investment_properties", "investments_fixed"],
            min_components=2,
        ),
        "note": "gap_fill: total_fixed_assets = sum of non-current asset components (min 2)",
    },

    # ── Balance Sheet: Current assets ─────────────────────────────────────────
    {
        "target": "total_current_assets",
        "fn": lambda fin: _sum_components(
            fin,
            ["inventories", "trade_receivables", "other_receivables",
             "cash", "short_term_investments"],
            min_components=2,
        ),
        "note": "gap_fill: total_current_assets = sum of current asset components (min 2)",
    },

    # ── Balance Sheet: Totals ─────────────────────────────────────────────────
    {
        "target": "total_assets",
        "fn": lambda fin: _sum_required(fin, "total_fixed_assets", "total_current_assets"),
        "note": "gap_fill: total_assets = total_fixed_assets + total_current_assets",
    },
    {
        "target": "total_liabilities",
        "fn": lambda fin: _sum_required(fin, "total_current_liabilities", "total_noncurrent_liabilities"),
        "note": "gap_fill: total_liabilities = current_liabilities + noncurrent_liabilities (both negative)",
    },
    {
        "target": "net_assets",
        "fn": lambda fin: _sum_required(fin, "total_assets", "total_liabilities"),
        "note": "gap_fill: net_assets = total_assets + total_liabilities (liabilities negative)",
    },
    {
        "target": "total_equity",
        "fn": lambda fin: _sum_with_optional(
            fin,
            required=["share_capital", "retained_earnings"],
            optional=["share_premium", "other_reserves", "minority_interest"],
            min_optional=0,
        ),
        "note": "gap_fill: total_equity = share_capital + retained_earnings + optional equity items",
    },

    # ── Cash Flow ─────────────────────────────────────────────────────────────
    {
        "target": "net_change_cash",
        "fn": lambda fin: (
            None
            if _g(fin, "closing_cash") is None or _g(fin, "opening_cash") is None
            else _g(fin, "closing_cash") - _g(fin, "opening_cash")
        ),
        "note": "gap_fill: net_change_cash = closing_cash - opening_cash",
    },
    {
        "target": "closing_cash",
        "fn": lambda fin: _sum_required(fin, "opening_cash", "net_change_cash"),
        "note": "gap_fill: closing_cash = opening_cash + net_change_cash",
    },
]


# ═══════════════════════════════════════════════════════════════════════════════
# Derivation rule table (single-row analytical metrics)
# ═══════════════════════════════════════════════════════════════════════════════
# Each entry has:
#   "name"     — Financial field to write
#   "requires" — fields that must be non-null to attempt computation (fast guard)
#   "fn"       — callable(fin) -> float | None; may have additional internal guards

def _total_capex_fn(fin: Any) -> float | None:
    capex_ppe = _g(fin, "capex_ppe")
    if capex_ppe is None:
        return None
    capex_int = _g(fin, "capex_intangibles") or 0.0
    return abs(capex_ppe) + abs(capex_int)


def _net_debt_fn(fin: Any) -> float | None:
    cash = _g(fin, "cash")
    if cash is None:
        return None
    stb = abs(_g(fin, "short_term_borrowings") or 0.0)
    ltb = abs(_g(fin, "long_term_borrowings") or 0.0)
    ll = abs(_g(fin, "lease_liabilities_noncurrent") or 0.0)
    sti = _g(fin, "short_term_investments") or 0.0
    return stb + ltb + ll - cash - sti


def _quick_ratio_fn(fin: Any) -> float | None:
    tca = _g(fin, "total_current_assets")
    tcl = _g(fin, "total_current_liabilities")
    if tca is None or tcl is None or tcl == 0:
        return None
    inv = _g(fin, "inventories") or 0.0
    return (tca - inv) / abs(tcl)


def _debt_to_equity_fn(fin: Any) -> float | None:
    eq = _g(fin, "total_equity")
    if eq is None or eq == 0:
        return None
    stb = abs(_g(fin, "short_term_borrowings") or 0.0)
    ltb = abs(_g(fin, "long_term_borrowings") or 0.0)
    return (stb + ltb) / eq


_DERIVATIONS: list[dict] = [
    # ── Profitability ─────────────────────────────────────────────────────────
    {
        "name": "gross_margin_pct",
        "requires": ["gross_profit", "revenue"],
        "fn": lambda fin: _safe_div(_g(fin, "gross_profit"), _g(fin, "revenue")),
    },
    {
        "name": "operating_margin_pct",
        "requires": ["operating_profit", "revenue"],
        "fn": lambda fin: _safe_div(_g(fin, "operating_profit"), _g(fin, "revenue")),
    },
    {
        "name": "net_margin_pct",
        "requires": ["profit_after_tax", "revenue"],
        "fn": lambda fin: _safe_div(_g(fin, "profit_after_tax"), _g(fin, "revenue")),
    },
    {
        "name": "ebitda",
        "requires": ["operating_profit", "depreciation", "amortisation"],
        "fn": lambda fin: (
            _g(fin, "operating_profit")
            + abs(_g(fin, "depreciation"))
            + abs(_g(fin, "amortisation"))
        ),
    },
    {
        "name": "ebitda_margin",
        "requires": ["ebitda", "revenue"],
        "fn": lambda fin: _safe_div(_g(fin, "ebitda"), _g(fin, "revenue")),
    },
    {
        "name": "return_on_assets",
        "requires": ["profit_after_tax", "total_assets"],
        "fn": lambda fin: _safe_div(_g(fin, "profit_after_tax"), _g(fin, "total_assets")),
    },
    {
        "name": "return_on_equity",
        "requires": ["profit_after_tax", "total_equity"],
        "fn": lambda fin: _safe_div(_g(fin, "profit_after_tax"), _g(fin, "total_equity")),
    },

    # ── Cash Flow & Capital ───────────────────────────────────────────────────
    {
        "name": "total_capex",
        "requires": ["capex_ppe"],
        "fn": _total_capex_fn,
    },
    {
        "name": "fcf",
        "requires": ["net_cash_operating", "total_capex"],
        "fn": lambda fin: (
            None
            if _g(fin, "net_cash_operating") is None or _g(fin, "total_capex") is None
            else _g(fin, "net_cash_operating") - _g(fin, "total_capex")
        ),
    },
    {
        # Fallback FCF using cash_from_operations; only if net_cash_operating is absent
        "name": "fcf_fallback",
        "requires": ["cash_from_operations", "total_capex"],
        "fn": lambda fin: (
            None
            if _g(fin, "cash_from_operations") is None
            or _g(fin, "total_capex") is None
            or _g(fin, "net_cash_operating") is not None
            else _g(fin, "cash_from_operations") - _g(fin, "total_capex")
        ),
    },
    {
        "name": "cash_conversion",
        "requires": ["fcf", "ebitda"],
        "fn": lambda fin: (
            None
            if _g(fin, "ebitda") is None or _g(fin, "ebitda") <= 0
            else _safe_div(_g(fin, "fcf"), _g(fin, "ebitda"))
        ),
    },
    {
        "name": "capex_to_revenue",
        "requires": ["total_capex", "revenue"],
        "fn": lambda fin: _safe_div(_g(fin, "total_capex"), _g(fin, "revenue")),
    },

    # ── Leverage & Liquidity ──────────────────────────────────────────────────
    {
        "name": "net_debt",
        "requires": ["cash"],
        "fn": _net_debt_fn,
    },
    {
        "name": "net_debt_to_ebitda",
        "requires": ["net_debt", "ebitda"],
        "fn": lambda fin: (
            None
            if _g(fin, "ebitda") is None or _g(fin, "ebitda") <= 0
            else _safe_div(_g(fin, "net_debt"), _g(fin, "ebitda"))
        ),
    },
    {
        "name": "current_ratio",
        "requires": ["total_current_assets", "total_current_liabilities"],
        "fn": lambda fin: (
            None
            if _g(fin, "total_current_liabilities") is None or _g(fin, "total_current_liabilities") == 0
            else abs(_g(fin, "total_current_assets")) / abs(_g(fin, "total_current_liabilities"))
        ),
    },
    {
        "name": "quick_ratio",
        "requires": ["total_current_assets", "total_current_liabilities"],
        "fn": _quick_ratio_fn,
    },
    {
        "name": "debt_to_equity",
        "requires": ["total_equity"],
        "fn": _debt_to_equity_fn,
    },
    {
        "name": "interest_cover",
        "requires": ["operating_profit", "finance_costs"],
        "fn": lambda fin: (
            None
            if _g(fin, "finance_costs") is None or _g(fin, "finance_costs") == 0
            else _g(fin, "operating_profit") / abs(_g(fin, "finance_costs"))
        ),
    },

    # ── Efficiency ────────────────────────────────────────────────────────────
    {
        "name": "asset_turnover",
        "requires": ["revenue", "total_assets"],
        "fn": lambda fin: _safe_div(_g(fin, "revenue"), _g(fin, "total_assets")),
    },
    {
        "name": "revenue_per_employee",
        "requires": ["revenue", "employee_count"],
        "fn": lambda fin: _safe_div(_g(fin, "revenue"), _g(fin, "employee_count")),
    },
    {
        "name": "profit_per_employee",
        "requires": ["operating_profit", "employee_count"],
        "fn": lambda fin: _safe_div(_g(fin, "operating_profit"), _g(fin, "employee_count")),
    },
]


# ═══════════════════════════════════════════════════════════════════════════════
# Validation rule table
# ═══════════════════════════════════════════════════════════════════════════════
# Each entry has:
#   "name"          — key used in validation_warnings JSON
#   "fields"        — all fields that must be non-null to attempt the check
#   "tolerance_pct" — relative difference tolerance (0.02 = 2%)
#   "fn"            — callable(fin) -> (computed, expected); both floats

_VALIDATIONS: list[dict] = [
    {
        "name": "bs_balance",
        "fields": ["total_assets", "total_liabilities", "net_assets"],
        "tolerance_pct": 0.02,
        "fn": lambda fin: (
            _g(fin, "total_assets") + _g(fin, "total_liabilities"),
            _g(fin, "net_assets"),
        ),
    },
    {
        "name": "equity_balance",
        "fields": ["net_assets", "total_equity"],
        "tolerance_pct": 0.02,
        "fn": lambda fin: (_g(fin, "net_assets"), _g(fin, "total_equity")),
    },
    {
        "name": "pl_gross_profit",
        "fields": ["revenue", "cost_of_sales", "gross_profit"],
        "tolerance_pct": 0.02,
        "fn": lambda fin: (
            _g(fin, "revenue") + _g(fin, "cost_of_sales"),
            _g(fin, "gross_profit"),
        ),
    },
    {
        "name": "pl_profit_after_tax",
        "fields": ["profit_before_tax", "tax_expense", "profit_after_tax"],
        "tolerance_pct": 0.02,
        "fn": lambda fin: (
            _g(fin, "profit_before_tax") + _g(fin, "tax_expense"),
            _g(fin, "profit_after_tax"),
        ),
    },
    {
        "name": "cf_cash_movement",
        "fields": ["opening_cash", "net_change_cash", "closing_cash"],
        "tolerance_pct": 0.02,
        "fn": lambda fin: (
            _g(fin, "opening_cash") + _g(fin, "net_change_cash"),
            _g(fin, "closing_cash"),
        ),
    },
    {
        "name": "cf_net_change",
        # 5% tolerance: FX effects on cash can be a separate line not captured here
        "fields": ["net_cash_operating", "net_cash_investing", "net_cash_financing", "net_change_cash"],
        "tolerance_pct": 0.05,
        "fn": lambda fin: (
            _g(fin, "net_cash_operating")
            + _g(fin, "net_cash_investing")
            + _g(fin, "net_cash_financing"),
            _g(fin, "net_change_cash"),
        ),
    },
]


# ═══════════════════════════════════════════════════════════════════════════════
# Processing functions
# ═══════════════════════════════════════════════════════════════════════════════

def _normalize_signs(
    fin: Any,
    audit: list[dict],
    company_number: str | None,
    filing_date: date | None,
) -> None:
    """Enforce sign conventions. Append TagAudit kwargs to audit for each flip."""
    period_str = str(getattr(fin, "period_end_date", None))

    for field in _NEGATIVE_FIELDS:
        val = _g(fin, field)
        if val is not None and val > 0:
            _s(fin, field, -val)
            audit.append({
                "company_number": company_number,
                "filing_date": filing_date,
                "raw_tag_name": f"sign_correction:{field}",
                "mapped_to_field": field,
                "context_period": period_str,
            })
            logger.debug("Sign corrected %s → negative for %s", field, company_number)

    for field in _POSITIVE_FIELDS:
        val = _g(fin, field)
        if val is not None and val < 0:
            _s(fin, field, -val)
            audit.append({
                "company_number": company_number,
                "filing_date": filing_date,
                "raw_tag_name": f"sign_correction:{field}",
                "mapped_to_field": field,
                "context_period": period_str,
            })
            logger.debug("Sign corrected %s → positive for %s", field, company_number)


def _apply_gap_fills(
    fin: Any,
    audit: list[dict],
    company_number: str | None,
    filing_date: date | None,
) -> None:
    """Apply gap-fill rules. Never overwrite non-null values."""
    period_str = str(getattr(fin, "period_end_date", None))

    for rule in _GAP_FILLS:
        target = rule["target"]
        if _g(fin, target) is not None:
            continue

        result = rule["fn"](fin)
        if result is None:
            continue

        _s(fin, target, result)
        audit.append({
            "company_number": company_number,
            "filing_date": filing_date,
            "raw_tag_name": rule["note"],
            "mapped_to_field": target,
            "context_period": period_str,
        })
        logger.debug("Gap-filled %s = %s for %s", target, result, company_number)


def _apply_derivations(fin: Any) -> None:
    """Compute analytical metrics. Skip if any required input is null."""
    for rule in _DERIVATIONS:
        if any(_g(fin, f) is None for f in rule["requires"]):
            continue
        result = rule["fn"](fin)
        if result is not None:
            _s(fin, rule["name"], result)


def _apply_validations(fin: Any) -> None:
    """
    Run consistency checks. If any fail, write a validation_warnings dict to fin.
    Never rejects data — just flags.
    """
    failed: dict[str, dict] = {}

    for rule in _VALIDATIONS:
        if any(_g(fin, f) is None for f in rule["fields"]):
            continue

        try:
            computed, expected = rule["fn"](fin)
        except Exception:
            continue

        if computed is None or expected is None:
            continue

        reference = max(abs(expected), abs(computed), 1.0)
        diff_pct = abs(computed - expected) / reference
        if diff_pct > rule["tolerance_pct"]:
            failed[rule["name"]] = {
                "expected": round(expected, 4),
                "actual": round(computed, 4),
                "diff_pct": round(diff_pct, 4),
            }
            logger.warning(
                "Validation '%s' failed for company_id=%s period=%s: diff=%.2f%%",
                rule["name"],
                getattr(fin, "company_id", None),
                getattr(fin, "period_end_date", None),
                diff_pct * 100,
            )

    fin.validation_warnings = (
        {"failed": list(failed.keys()), "details": failed} if failed else None
    )


# ═══════════════════════════════════════════════════════════════════════════════
# Public entry points
# ═══════════════════════════════════════════════════════════════════════════════

def compute(
    fin: Any,
    company_number: str | None = None,
    filing_date: date | None = None,
) -> list[dict]:
    """
    Mutate a Financial ORM row in place, running the full single-row pipeline:
      sign normalisation → gap-fills → derivations → validations.

    Returns a list of dicts suitable for constructing TagAudit records (for sign
    corrections and gap-fills). The caller is responsible for persisting them.
    """
    audit: list[dict] = []
    _normalize_signs(fin, audit, company_number, filing_date)
    _apply_gap_fills(fin, audit, company_number, filing_date)
    _apply_derivations(fin)
    _apply_validations(fin)
    return audit


# ── Cross-period helpers ───────────────────────────────────────────────────────

def _yoy_growth(current: float | None, prior: float | None) -> float | None:
    if current is None or prior is None or prior == 0:
        return None
    return (current - prior) / abs(prior)


def _cagr(
    sorted_fins: list[Any],
    current_fin: Any,
    field: str,
    lookback_years: int,
) -> float | None:
    """
    CAGR from the most-recent row at-or-before (current_period - lookback_years)
    to current_fin. Returns None if insufficient data.
    """
    current_val = _g(current_fin, field)
    current_end: date | None = getattr(current_fin, "period_end_date", None)
    if current_val is None or current_end is None:
        return None

    cutoff = current_end.replace(year=current_end.year - lookback_years)

    # Most recent row whose period_end_date is at or before the cutoff
    candidates = [
        f for f in sorted_fins
        if f is not current_fin
        and getattr(f, "period_end_date", None) is not None
        and getattr(f, "period_end_date") <= cutoff
        and _g(f, field) is not None
    ]
    if not candidates:
        return None

    base_fin = max(candidates, key=lambda f: getattr(f, "period_end_date"))
    base_val = _g(base_fin, field)
    base_end: date = getattr(base_fin, "period_end_date")

    if base_val is None or base_val == 0:
        return None

    years = (current_end - base_end).days / 365.25
    if years < 1:
        return None

    try:
        return (current_val / base_val) ** (1.0 / years) - 1.0
    except (ZeroDivisionError, ValueError):
        return None


async def compute_cross_period(company_id: int, session: AsyncSession) -> None:
    """
    Compute YoY growth rates and CAGRs for all non-comparative Financial rows
    belonging to company_id. Mutates rows in place; caller must commit.

    Must be called AFTER flushing all newly created/updated rows for the company
    so they are visible within the same transaction.
    """
    from db import Financial  # deferred to avoid circular import at module load

    result = await session.execute(
        select(Financial)
        .where(
            Financial.company_id == company_id,
            Financial.is_comparative.is_(False),
        )
        .order_by(Financial.period_end_date.asc())
    )
    fins = list(result.scalars().all())

    if len(fins) < 2:
        return

    for i, fin in enumerate(fins):
        prev = fins[i - 1] if i > 0 else None

        fin.revenue_yoy_growth = _yoy_growth(
            _g(fin, "revenue"), _g(prev, "revenue") if prev else None
        )
        fin.profit_yoy_growth = _yoy_growth(
            _g(fin, "profit_after_tax"), _g(prev, "profit_after_tax") if prev else None
        )
        fin.ebitda_yoy_growth = _yoy_growth(
            _g(fin, "ebitda"), _g(prev, "ebitda") if prev else None
        )
        fin.revenue_cagr_3yr = _cagr(fins, fin, "revenue", 3)
        fin.revenue_cagr_5yr = _cagr(fins, fin, "revenue", 5)
