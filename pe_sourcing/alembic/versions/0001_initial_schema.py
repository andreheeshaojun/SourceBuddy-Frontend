"""Initial schema

Revision ID: 0001
Revises:
Create Date: 2026-04-01 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "companies",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("company_number", sa.String(20), nullable=False),
        sa.Column("company_name", sa.Text(), nullable=True),
        sa.Column("company_status", sa.String(50), nullable=True),
        sa.Column("company_type", sa.String(100), nullable=True),
        sa.Column("date_of_creation", sa.Date(), nullable=True),
        sa.Column("sic_codes", postgresql.JSONB(), nullable=True),
        sa.Column("registered_address", postgresql.JSONB(), nullable=True),
        sa.Column("region", sa.String(100), nullable=True),
        sa.Column("is_subsidiary", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("parent_company_number", sa.String(20), nullable=True),
        sa.Column("dedup_group_id", sa.String(50), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("company_number"),
    )
    op.create_index("ix_companies_company_number", "companies", ["company_number"])

    op.create_table(
        "ingestion_metadata",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("key", sa.String(100), nullable=False),
        sa.Column("value", sa.Text(), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("key"),
    )

    op.create_table(
        "ingestion_jobs",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("job_type", sa.Enum("search", "bulk", name="jobtype"), nullable=False),
        sa.Column("parameters", postgresql.JSONB(), nullable=True),
        sa.Column("status", sa.Enum("pending", "running", "completed", "failed", name="jobstatus"), nullable=False, server_default="pending"),
        sa.Column("total_companies", sa.Integer(), nullable=True),
        sa.Column("processed_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("failed_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("started_at", sa.DateTime(), nullable=True),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("error_log", postgresql.JSONB(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "officers",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("company_id", sa.BigInteger(), nullable=False),
        sa.Column("officer_id", sa.String(200), nullable=False),
        sa.Column("name", sa.Text(), nullable=True),
        sa.Column("role", sa.String(100), nullable=True),
        sa.Column("appointed_on", sa.Date(), nullable=True),
        sa.Column("resigned_on", sa.Date(), nullable=True),
        sa.Column("nationality", sa.String(100), nullable=True),
        sa.Column("occupation", sa.Text(), nullable=True),
        sa.Column("dob_month", sa.Integer(), nullable=True),
        sa.Column("dob_year", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("company_id", "officer_id"),
    )

    op.create_table(
        "pscs",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("company_id", sa.BigInteger(), nullable=False),
        sa.Column("psc_id", sa.String(200), nullable=False),
        sa.Column("name", sa.Text(), nullable=True),
        sa.Column("kind", sa.String(100), nullable=True),
        sa.Column("natures_of_control", postgresql.JSONB(), nullable=True),
        sa.Column("ownership_band", sa.String(50), nullable=True),
        sa.Column("notified_on", sa.Date(), nullable=True),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("company_id", "psc_id"),
    )

    op.create_table(
        "financials",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("company_id", sa.BigInteger(), nullable=False),
        sa.Column("period_end_date", sa.Date(), nullable=True),
        sa.Column("period_start_date", sa.Date(), nullable=True),
        sa.Column("filing_date", sa.Date(), nullable=True),
        sa.Column("data_quality", sa.Enum("full", "balance_sheet_only", "minimal", name="dataquality"), nullable=True),
        sa.Column("is_consolidated", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("is_comparative", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("revenue", sa.Float(), nullable=True),
        sa.Column("cost_of_sales", sa.Float(), nullable=True),
        sa.Column("gross_profit", sa.Float(), nullable=True),
        sa.Column("operating_profit", sa.Float(), nullable=True),
        sa.Column("net_profit", sa.Float(), nullable=True),
        sa.Column("depreciation", sa.Float(), nullable=True),
        sa.Column("amortisation", sa.Float(), nullable=True),
        sa.Column("total_assets", sa.Float(), nullable=True),
        sa.Column("total_liabilities", sa.Float(), nullable=True),
        sa.Column("net_assets", sa.Float(), nullable=True),
        sa.Column("fixed_assets", sa.Float(), nullable=True),
        sa.Column("current_assets", sa.Float(), nullable=True),
        sa.Column("creditors", sa.Float(), nullable=True),
        sa.Column("cash", sa.Float(), nullable=True),
        sa.Column("employee_count", sa.Float(), nullable=True),
        sa.Column("gross_margin_pct", sa.Float(), nullable=True),
        sa.Column("ebitda", sa.Float(), nullable=True),
        sa.Column("ebitda_margin", sa.Float(), nullable=True),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("company_id", "period_end_date", "is_consolidated"),
    )

    op.create_table(
        "filings",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("company_id", sa.BigInteger(), nullable=False),
        sa.Column("filing_type", sa.String(50), nullable=True),
        sa.Column("filing_date", sa.Date(), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("document_url", sa.Text(), nullable=True),
        sa.Column("local_file_path", sa.Text(), nullable=True),
        sa.Column("filing_format", sa.Enum("ixbrl", "pdf", name="filingformat"), nullable=True),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "charges",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("company_id", sa.BigInteger(), nullable=False),
        sa.Column("charge_code", sa.String(100), nullable=True),
        sa.Column("status", sa.String(50), nullable=True),
        sa.Column("lender", sa.Text(), nullable=True),
        sa.Column("created_on", sa.Date(), nullable=True),
        sa.Column("delivered_on", sa.Date(), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "narratives",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("company_id", sa.BigInteger(), nullable=False),
        sa.Column("filing_date", sa.Date(), nullable=True),
        sa.Column("section_type", sa.Enum(
            "strategic_report", "directors_report", "principal_activities",
            "auditor_report", "notes", name="narrativesectiontype"
        ), nullable=True),
        sa.Column("text_content", sa.Text(), nullable=True),
        sa.Column("embedding_id", sa.BigInteger(), nullable=True),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "tag_audit",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("company_number", sa.String(20), nullable=True),
        sa.Column("filing_date", sa.Date(), nullable=True),
        sa.Column("raw_tag_name", sa.Text(), nullable=True),
        sa.Column("mapped_to_field", sa.String(100), nullable=True),
        sa.Column("context_period", sa.String(50), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade() -> None:
    op.drop_table("tag_audit")
    op.drop_table("narratives")
    op.drop_table("charges")
    op.drop_table("filings")
    op.drop_table("financials")
    op.drop_table("pscs")
    op.drop_table("officers")
    op.drop_table("ingestion_jobs")
    op.drop_table("ingestion_metadata")
    op.drop_index("ix_companies_company_number", "companies")
    op.drop_table("companies")
