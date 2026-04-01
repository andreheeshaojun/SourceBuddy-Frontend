"""Add validation_warnings and new derived-metric columns to financials

Revision ID: 0004
Revises: 0003
Create Date: 2026-04-02 00:00:00.000000

Changes:
  - Add validation_warnings JSONB column to financials
  - Add new derived metric columns:
      return_on_assets, return_on_equity
      fcf_fallback, cash_conversion, capex_to_revenue
      net_debt_to_ebitda, quick_ratio, debt_to_equity, interest_cover
      asset_turnover, revenue_per_employee, profit_per_employee
      revenue_yoy_growth, profit_yoy_growth, ebitda_yoy_growth
      revenue_cagr_3yr, revenue_cagr_5yr
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "0004"
down_revision: Union[str, None] = "0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Columns added in this migration
_NEW_FLOAT_COLS = [
    # Profitability
    "return_on_assets",
    "return_on_equity",
    # Cash flow
    "fcf_fallback",
    "cash_conversion",
    "capex_to_revenue",
    # Leverage & liquidity
    "net_debt_to_ebitda",
    "quick_ratio",
    "debt_to_equity",
    "interest_cover",
    # Efficiency
    "asset_turnover",
    "revenue_per_employee",
    "profit_per_employee",
    # Year-over-year growth (stored on the more recent period's row)
    "revenue_yoy_growth",
    "profit_yoy_growth",
    "ebitda_yoy_growth",
    # CAGR
    "revenue_cagr_3yr",
    "revenue_cagr_5yr",
]


def upgrade() -> None:
    # Validation warnings — JSONB so we can store {"failed": [...], "details": {...}}
    op.add_column(
        "financials",
        sa.Column("validation_warnings", JSONB(), nullable=True),
    )

    # New derived metric float columns
    for col in _NEW_FLOAT_COLS:
        op.add_column("financials", sa.Column(col, sa.Float(), nullable=True))


def downgrade() -> None:
    for col in reversed(_NEW_FLOAT_COLS):
        op.drop_column("financials", col)
    op.drop_column("financials", "validation_warnings")
