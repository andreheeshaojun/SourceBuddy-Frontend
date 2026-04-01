"""
iXBRL parser.

Extracts financial facts from downloaded iXBRL files using ixbrl-parse.
Maps UK GAAP / FRS 102 and IFRS taxonomy tags to standardised output fields.

Key behaviours:
- Missing tags → None (never zero).
- Produces one Financial record per context period found in the filing.
- Duration items (P&L, cash flow) grouped by start/end date context.
- Instant items (balance sheet) grouped by instant date context.
- Marks prior-year comparatives with is_comparative=True.
- Derived fields computed only when all required inputs are present.
- Unmatched tags logged to tag_audit table.
"""

import logging
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

logger = logging.getLogger(__name__)

# ─── Tag mapping: output_field → [candidate suffixes, most-specific first] ────
#
# Rules:
#   1. Try FRS 102 tags first (listed first), then IFRS.
#   2. Match most specific tag first, fall back to broader.
#   3. Suffix/exact matching (case-insensitive).

TAG_MAP: dict[str, list[str]] = {
    # ── Income Statement ──────────────────────────────────────────────────────
    "revenue": [
        "TurnoverRevenue", "TurnoverGrossRevenue", "Turnover",
        "RevenueFromContractsWithCustomers", "Revenue",
    ],
    "cost_of_sales": [
        "CostSales", "CostOfSales",
    ],
    "gross_profit": [
        "GrossProfit", "GrossProfitLoss",
    ],
    "distribution_costs": [
        "DistributionCosts", "SellingExpense",
    ],
    "admin_expenses": [
        "AdministrativeExpenses", "AdministrativeExpense",
    ],
    "other_operating_income": [
        "OtherOperatingIncomeFormat2", "OtherOperatingIncome", "OtherIncome",
    ],
    "operating_profit": [
        "OperatingProfit", "OperatingProfitLoss", "ProfitLossBeforeInterest",
        "ProfitLossFromOperatingActivities",
    ],
    "finance_income": [
        "InterestReceivableSimilarIncome", "InterestIncome", "FinanceIncome",
    ],
    "finance_costs": [
        "InterestPayableSimilarCharges", "InterestExpense", "FinanceCosts",
    ],
    "profit_before_tax": [
        "ProfitLossBeforeTax",
    ],
    "tax_expense": [
        "TaxOnProfitOrLossOnOrdinaryActivities", "TaxExpenseCredit",
        "IncomeTaxExpenseContinuingOperations",
    ],
    "profit_after_tax": [
        "ProfitLossForPeriod", "ProfitLoss", "ProfitForYear",
    ],
    "exceptional_items": [
        "ExceptionalItemsTotal", "ExceptionalItems",
    ],
    "depreciation": [
        "DepreciationAmortisation", "DepreciationPropertyPlantEquipment",
        "Depreciation", "DepreciationTangibleAssets",
        "DepreciationAndAmortisationExpense",
    ],
    "amortisation": [
        "AmortisationIntangibleAssets", "Amortisation", "AmortisationExpense",
    ],
    "employee_costs": [
        "StaffCostsEmployeeBenefitsExpense", "StaffCosts",
        "WagesSalaries", "EmployeeBenefitsExpense",
    ],
    "dividends": [
        "DividendsPaidOrdinaryShares", "DividendsPaid", "EquityDividendsPaid",
        "DividendsPaidClassifiedAsFinancingActivities",
    ],

    # ── Balance Sheet: Non-current assets ────────────────────────────────────
    "intangible_assets": [
        "IntangibleAssetsGoodwill", "IntangibleAssets",
        "IntangibleAssetsOtherThanGoodwill",
    ],
    "goodwill": [
        "Goodwill",
    ],
    "tangible_fixed_assets": [
        "TangibleFixedAssets", "PropertyPlantEquipment",
        "PropertyPlantAndEquipment",
    ],
    "right_of_use_assets": [
        "RightOfUseAssets",
    ],
    "investment_properties": [
        "InvestmentProperties", "InvestmentProperty",
    ],
    "investments_fixed": [
        "FixedAssetInvestments", "Investments",
        "InvestmentsInSubsidiariesJointVenturesAndAssociates",
    ],
    "total_fixed_assets": [
        "FixedAssets", "TotalNonCurrentAssets", "NonCurrentAssets",
        "NoncurrentAssets",
    ],

    # ── Balance Sheet: Current assets ─────────────────────────────────────────
    "inventories": [
        "Stocks", "Inventories",
    ],
    "trade_receivables": [
        "TradeDebtors", "TradeReceivables", "TradeAndOtherCurrentReceivables",
    ],
    "other_receivables": [
        "OtherDebtors", "OtherReceivables", "OtherCurrentReceivables",
    ],
    "cash": [
        "CashBankInHand", "CashCashEquivalents", "CashAndCashEquivalents", "Cash",
    ],
    "short_term_investments": [
        "CurrentAssetInvestments", "OtherCurrentFinancialAssets",
    ],
    "total_current_assets": [
        "CurrentAssets",
    ],

    # ── Balance Sheet: Totals ─────────────────────────────────────────────────
    "total_assets": [
        "TotalAssets", "AssetsTotal", "Assets",
    ],

    # ── Balance Sheet: Current liabilities ───────────────────────────────────
    "trade_payables": [
        "TradeCreditors", "TradePayables", "TradeAndOtherCurrentPayables",
    ],
    "other_payables": [
        "OtherCreditors", "OtherCurrentPayables",
    ],
    "accruals_deferred_income": [
        "AccrualsAndDeferredIncome", "DeferredIncome", "Accruals",
    ],
    "short_term_borrowings": [
        "CreditorsAmountsFallingDueWithinOneYearBorrowings",
        "BankLoansOverdrafts", "CurrentBorrowings",
    ],
    "current_tax_liability": [
        "TaxationSocialSecurity", "CurrentTaxLiabilities",
        "CurrentTaxLiabilitiesCurrent",
    ],
    "total_current_liabilities": [
        "CreditorsAmountsFallingDueWithinOneYear",
        "CreditorsDueWithinOneYear", "CurrentLiabilities",
    ],

    # ── Balance Sheet: Non-current liabilities ────────────────────────────────
    "long_term_borrowings": [
        "CreditorsAmountsFallingDueAfterOneYearBorrowings",
        "BankBorrowings", "NoncurrentBorrowings", "BondsIssued",
    ],
    "lease_liabilities_noncurrent": [
        "LeaseLiabilitiesNonCurrent", "LeaseLiabilities",
    ],
    "provisions": [
        "ProvisionsForLiabilities", "Provisions",
    ],
    "pension_obligations": [
        "PensionObligations", "RetirementBenefitObligations",
        "DefinedBenefitObligation", "NetDefinedBenefitLiability",
    ],
    "deferred_tax": [
        "DeferredTaxLiability", "DeferredTaxAsset", "DeferredTax",
        "DeferredTaxLiabilities", "DeferredTaxAssets",
    ],
    "total_noncurrent_liabilities": [
        "CreditorsAmountsFallingDueAfterMoreThanOneYear",
        "NonCurrentLiabilities", "NoncurrentLiabilities",
    ],

    # ── Balance Sheet: Equity ─────────────────────────────────────────────────
    "total_liabilities": [
        "TotalLiabilities", "TotalCreditors", "Liabilities",
    ],
    "net_assets": [
        "NetAssetsLiabilities", "NetAssets", "Equity",
    ],
    "share_capital": [
        "CalledUpShareCapital", "ShareCapital", "IssuedCapital",
    ],
    "share_premium": [
        "SharePremiumAccount", "SharePremium",
    ],
    "retained_earnings": [
        "RetainedEarningsAccumulatedLosses", "ProfitLossAccountReserve",
        "RetainedEarnings",
    ],
    "other_reserves": [
        "RevaluationReserve", "HedgingReserve", "OtherReserves",
    ],
    "total_equity": [
        "TotalShareholdersFunds", "ShareholdersEquity", "TotalEquity",
        "EquityAttributableToOwnersOfParent",
    ],
    "minority_interest": [
        "MinorityInterest", "NonControllingInterest", "NonControllingInterests",
    ],

    # ── Cash Flow Statement ───────────────────────────────────────────────────
    "cash_from_operations": [
        "CashGeneratedFromOperations", "NetCashFromOperatingActivities",
        "CashFlowsFromUsedInOperatingActivities",
    ],
    "tax_paid": [
        "TaxesPaid", "IncomeTaxesPaidRefund",
    ],
    "net_cash_operating": [
        "NetCashGeneratedFromOperatingActivities",
    ],
    "capex_ppe": [
        "PurchasePropertyPlantEquipment", "PurchaseOfPropertyPlantAndEquipment",
    ],
    "capex_intangibles": [
        "PurchaseIntangibleAssets", "PurchaseOfIntangibleAssets",
    ],
    "proceeds_disposal_ppe": [
        "ProceedsSalePropertyPlantEquipment",
        "ProceedsFromSalesOfPropertyPlantAndEquipment",
    ],
    "acquisitions": [
        "AcquisitionOfSubsidiaries", "PurchaseOfBusinesses",
    ],
    "investment_income_received": [
        "InterestReceivedClassifiedAsInvestingActivities", "InterestReceived",
    ],
    "net_cash_investing": [
        "NetCashUsedInInvestingActivities",
        "CashFlowsFromUsedInInvestingActivities",
    ],
    "proceeds_borrowings": [
        "ProceedsFromBorrowings",
    ],
    "repayment_borrowings": [
        "RepaymentsOfBorrowings",
    ],
    "dividends_paid_cf": [
        "DividendsPaidClassifiedAsFinancingActivities",
    ],
    "lease_payments": [
        "PaymentsOfLeaseLiabilities", "CapitalElementLeasePayments",
    ],
    "net_cash_financing": [
        "NetCashUsedInFinancingActivities",
        "CashFlowsFromUsedInFinancingActivities",
    ],
    "net_change_cash": [
        "NetIncreaseDecreaseInCashAndCashEquivalents",
        "IncreaseDecreaseInCashAndCashEquivalents",
    ],
    "opening_cash": [
        "CashCashEquivalentsAtBeginningOfPeriod",
    ],
    "closing_cash": [
        "CashCashEquivalentsAtEndOfPeriod",
    ],

    # ── Supplementary ─────────────────────────────────────────────────────────
    "employee_count": [
        "AverageNumberEmployeesDuringPeriod", "AverageNumberOfEmployees",
        "EmployeeNumbers", "NumberEmployees",
    ],
    "director_remuneration": [
        "DirectorsRemuneration", "DirectorsEmoluments",
    ],
    "audit_fees": [
        "AuditFees", "FeesPayableToEntityAuditor",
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
    """Check if norm_tag matches any candidate (exact or suffix, case-insensitive)."""
    norm_lower = norm_tag.lower()
    for c in candidates:
        c_lower = c.lower()
        if norm_lower == c_lower:
            return True
        if norm_lower.endswith(c_lower):
            return True
    return False


def _map_tag_to_field(norm_tag: str) -> str | None:
    """Return the output field name for a normalised tag, or None if unmatched."""
    for field_name, candidates in TAG_MAP.items():
        if _match_tag(norm_tag, candidates):
            return field_name
    return None


def _safe_div(a: float | None, b: float | None) -> float | None:
    if a is not None and b is not None and b != 0:
        return a / b
    return None


def _derive_fields(v: dict) -> dict:
    rev = v.get("revenue")
    gp = v.get("gross_profit")
    op = v.get("operating_profit")
    dep = v.get("depreciation")
    amor = v.get("amortisation")
    pat = v.get("profit_after_tax")
    capex_ppe = v.get("capex_ppe")
    capex_int = v.get("capex_intangibles")
    nco = v.get("net_cash_operating")
    stb = v.get("short_term_borrowings")
    ltb = v.get("long_term_borrowings")
    ll = v.get("lease_liabilities_noncurrent")
    cash = v.get("cash")
    sti = v.get("short_term_investments")
    tca = v.get("total_current_assets")
    tcl = v.get("total_current_liabilities")

    # Margins
    gross_margin_pct = _safe_div(gp, rev)
    operating_margin_pct = _safe_div(op, rev)
    net_margin_pct = _safe_div(pat, rev)

    # EBITDA — null if operating_profit, depreciation, or amortisation missing
    ebitda = None
    if op is not None and dep is not None and amor is not None:
        ebitda = op + dep + amor
    ebitda_margin = _safe_div(ebitda, rev)

    # Capex — null if either component missing
    total_capex = None
    if capex_ppe is not None and capex_int is not None:
        total_capex = capex_ppe + capex_int

    # FCF — null if either component missing
    fcf = None
    if nco is not None and total_capex is not None:
        fcf = nco - total_capex

    # Net debt — STB, LTB, LL, cash all required; STI optional (0 if absent)
    net_debt = None
    if all(x is not None for x in [stb, ltb, ll, cash]):
        net_debt = stb + ltb + ll - cash - (sti or 0)

    # Current ratio
    current_ratio = _safe_div(tca, tcl)

    return {
        "gross_margin_pct": gross_margin_pct,
        "operating_margin_pct": operating_margin_pct,
        "net_margin_pct": net_margin_pct,
        "ebitda": ebitda,
        "ebitda_margin": ebitda_margin,
        "total_capex": total_capex,
        "fcf": fcf,
        "net_debt": net_debt,
        "current_ratio": current_ratio,
    }


def _classify_data_quality(v: dict) -> str:
    has_pl = v.get("revenue") is not None or v.get("profit_after_tax") is not None
    has_bs = v.get("total_assets") is not None or v.get("net_assets") is not None
    has_cf = (
        v.get("net_cash_operating") is not None
        or v.get("cash_from_operations") is not None
    )
    if has_pl and has_bs and has_cf:
        return "full"
    if has_pl and has_bs:
        return "pl_and_bs"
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
        # from ixbrl_parse import IXBRL
        from ixbrl_parse.ixbrl import XbrlInstance
        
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

            # Value
            try:
                value = float(fact.value) if fact.value is not None else None
            except (TypeError, ValueError):
                value = None

            bucket = period_buckets[bucket_key]
            # Keep first non-null value (most-specific tag matched first via TAG_MAP ordering)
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
