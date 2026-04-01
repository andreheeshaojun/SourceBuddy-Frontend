"""Add PDF extraction support: extraction_source on financials, pdf_extraction_log table

Revision ID: 0003
Revises: 0002
Create Date: 2026-04-01 00:00:00.000000
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Extend dataquality enum with pdf_unverified
    op.execute("ALTER TYPE dataquality ADD VALUE IF NOT EXISTS 'pdf_unverified'")

    # Add extraction_source to financials (default 'ixbrl' for existing rows)
    op.add_column(
        "financials",
        sa.Column("extraction_source", sa.String(20), nullable=True, server_default="ixbrl"),
    )

    # Create pdf_extraction_log table
    op.create_table(
        "pdf_extraction_log",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True, nullable=False),
        sa.Column("company_number", sa.String(20), nullable=True),
        sa.Column("filing_date", sa.Date(), nullable=True),
        sa.Column("attempted_at", sa.DateTime(), nullable=False),
        sa.Column("success", sa.Boolean(), nullable=False),
        sa.Column("detected_unit", sa.String(20), nullable=True),
        sa.Column("validation_warnings", sa.JSON(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
    )
    op.create_index(
        "ix_pdf_extraction_log_company_number",
        "pdf_extraction_log",
        ["company_number"],
    )


def downgrade() -> None:
    op.drop_index("ix_pdf_extraction_log_company_number", table_name="pdf_extraction_log")
    op.drop_table("pdf_extraction_log")
    op.drop_column("financials", "extraction_source")
    # Note: removing enum values requires recreating the type in PostgreSQL;
    # downgrade leaves 'pdf_unverified' in the enum as a safe no-op.
