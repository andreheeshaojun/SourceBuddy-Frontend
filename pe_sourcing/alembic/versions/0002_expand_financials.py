"""Expand financials table — full 3-statement extraction

Revision ID: 0002
Revises: 0001
Create Date: 2026-04-01 00:00:00.000000

Changes:
  - Add 'pl_and_bs' value to dataquality enum
  - Add currency column
  - Rename: net_profit → profit_after_tax, fixed_assets → tangible_fixed_assets,
            current_assets → total_current_assets
  - Drop: creditors (replaced by granular fields below)
  - Add ~60 new nullable float columns covering the full income statement,
    balance sheet, cash flow statement, supplementary data, and derived metrics
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ── Extend enum ───────────────────────────────────────────────────────────
    # PostgreSQL requires ADD VALUE outside a transaction block; alembic handles
    # this automatically when using op.execute with IF NOT EXISTS.
    op.execute("ALTER TYPE dataquality ADD VALUE IF NOT EXISTS 'pl_and_bs'")

    # ── Rename existing columns ───────────────────────────────────────────────
    op.alter_column("financials", "net_profit", new_column_name="profit_after_tax")
    op.alter_column("financials", "fixed_assets", new_column_name="tangible_fixed_assets")
    op.alter_column("financials", "current_assets", new_column_name="total_current_assets")

    # ── Drop superseded column ────────────────────────────────────────────────
    op.drop_column("financials", "creditors")

    # ── New meta column ───────────────────────────────────────────────────────
    op.add_column("financials", sa.Column("currency", sa.String(3), nullable=True))

    # ── Income Statement (new fields) ─────────────────────────────────────────
    for col in [
        "distribution_costs", "admin_expenses", "other_operating_income",
        "finance_income", "finance_costs", "profit_before_tax", "tax_expense",
        "exceptional_items", "employee_costs", "dividends",
    ]:
        op.add_column("financials", sa.Column(col, sa.Float(), nullable=True))

    # ── Balance Sheet: Non-current assets ────────────────────────────────────
    for col in [
        "intangible_assets", "goodwill", "right_of_use_assets",
        "investment_properties", "investments_fixed", "total_fixed_assets",
    ]:
        op.add_column("financials", sa.Column(col, sa.Float(), nullable=True))

    # ── Balance Sheet: Current assets ─────────────────────────────────────────
    for col in ["inventories", "trade_receivables", "other_receivables", "short_term_investments"]:
        op.add_column("financials", sa.Column(col, sa.Float(), nullable=True))

    # ── Balance Sheet: Current liabilities ───────────────────────────────────
    for col in [
        "trade_payables", "other_payables", "accruals_deferred_income",
        "short_term_borrowings", "current_tax_liability", "total_current_liabilities",
    ]:
        op.add_column("financials", sa.Column(col, sa.Float(), nullable=True))

    # ── Balance Sheet: Non-current liabilities ────────────────────────────────
    for col in [
        "long_term_borrowings", "lease_liabilities_noncurrent", "provisions",
        "pension_obligations", "deferred_tax", "total_noncurrent_liabilities",
    ]:
        op.add_column("financials", sa.Column(col, sa.Float(), nullable=True))

    # ── Balance Sheet: Equity ─────────────────────────────────────────────────
    for col in [
        "share_capital", "share_premium", "retained_earnings",
        "other_reserves", "total_equity", "minority_interest",
    ]:
        op.add_column("financials", sa.Column(col, sa.Float(), nullable=True))

    # ── Cash Flow Statement ───────────────────────────────────────────────────
    for col in [
        "cash_from_operations", "tax_paid", "net_cash_operating",
        "capex_ppe", "capex_intangibles", "proceeds_disposal_ppe",
        "acquisitions", "investment_income_received", "net_cash_investing",
        "proceeds_borrowings", "repayment_borrowings", "dividends_paid_cf",
        "lease_payments", "net_cash_financing",
        "net_change_cash", "opening_cash", "closing_cash",
    ]:
        op.add_column("financials", sa.Column(col, sa.Float(), nullable=True))

    # ── Supplementary ─────────────────────────────────────────────────────────
    for col in ["director_remuneration", "audit_fees"]:
        op.add_column("financials", sa.Column(col, sa.Float(), nullable=True))

    # ── Derived metrics (new) ─────────────────────────────────────────────────
    for col in [
        "operating_margin_pct", "net_margin_pct",
        "total_capex", "fcf", "net_debt", "current_ratio",
    ]:
        op.add_column("financials", sa.Column(col, sa.Float(), nullable=True))


def downgrade() -> None:
    # Drop all added columns
    for col in [
        "current_ratio", "net_debt", "fcf", "total_capex",
        "net_margin_pct", "operating_margin_pct",
        "audit_fees", "director_remuneration",
        "closing_cash", "opening_cash", "net_change_cash",
        "net_cash_financing", "lease_payments", "dividends_paid_cf",
        "repayment_borrowings", "proceeds_borrowings",
        "net_cash_investing", "investment_income_received", "acquisitions",
        "proceeds_disposal_ppe", "capex_intangibles", "capex_ppe",
        "net_cash_operating", "tax_paid", "cash_from_operations",
        "minority_interest", "total_equity", "other_reserves",
        "retained_earnings", "share_premium", "share_capital",
        "total_noncurrent_liabilities", "deferred_tax", "pension_obligations",
        "provisions", "lease_liabilities_noncurrent", "long_term_borrowings",
        "total_current_liabilities", "current_tax_liability", "short_term_borrowings",
        "accruals_deferred_income", "other_payables", "trade_payables",
        "short_term_investments", "other_receivables", "trade_receivables", "inventories",
        "total_fixed_assets", "investments_fixed", "investment_properties",
        "right_of_use_assets", "goodwill", "intangible_assets",
        "dividends", "employee_costs", "exceptional_items",
        "tax_expense", "profit_before_tax", "finance_costs", "finance_income",
        "other_operating_income", "admin_expenses", "distribution_costs",
        "currency",
    ]:
        op.drop_column("financials", col)

    # Restore renamed columns
    op.alter_column("financials", "profit_after_tax", new_column_name="net_profit")
    op.alter_column("financials", "tangible_fixed_assets", new_column_name="fixed_assets")
    op.alter_column("financials", "total_current_assets", new_column_name="current_assets")

    # Restore dropped column
    op.add_column("financials", sa.Column("creditors", sa.Float(), nullable=True))

    # Note: removing enum values requires recreating the type in PostgreSQL;
    # downgrade leaves 'pl_and_bs' in the enum as a safe no-op.
