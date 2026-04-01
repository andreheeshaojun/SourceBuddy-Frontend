"""
SQLAlchemy async ORM — all backend-owned tables.
"""

import enum
from datetime import date, datetime
from typing import Optional

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from config import CFG

_db_url = CFG.DATABASE_URL
if "postgresql://" in _db_url and "+asyncpg" not in _db_url:
    _db_url = _db_url.replace("postgresql://", "postgresql+asyncpg://")
engine = create_async_engine(_db_url, echo=False, pool_pre_ping=True, connect_args={"statement_cache_size": 0})
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


class Base(DeclarativeBase):
    pass


# ─── Enums ────────────────────────────────────────────────────────────────────

class JobStatus(str, enum.Enum):
    pending = "pending"
    running = "running"
    completed = "completed"
    failed = "failed"


class JobType(str, enum.Enum):
    search = "search"
    bulk = "bulk"


class DataQuality(str, enum.Enum):
    full = "full"
    balance_sheet_only = "balance_sheet_only"
    minimal = "minimal"


class FilingFormat(str, enum.Enum):
    ixbrl = "ixbrl"
    pdf = "pdf"


class NarrativeSectionType(str, enum.Enum):
    strategic_report = "strategic_report"
    directors_report = "directors_report"
    principal_activities = "principal_activities"
    auditor_report = "auditor_report"
    notes = "notes"


# ─── Tables ───────────────────────────────────────────────────────────────────

class Company(Base):
    __tablename__ = "companies"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    company_number: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    company_name: Mapped[Optional[str]] = mapped_column(Text)
    company_status: Mapped[Optional[str]] = mapped_column(String(50))
    company_type: Mapped[Optional[str]] = mapped_column(String(100))
    date_of_creation: Mapped[Optional[date]] = mapped_column()
    sic_codes: Mapped[Optional[dict]] = mapped_column(JSONB)
    registered_address: Mapped[Optional[dict]] = mapped_column(JSONB)
    region: Mapped[Optional[str]] = mapped_column(String(100))
    is_subsidiary: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    parent_company_number: Mapped[Optional[str]] = mapped_column(String(20))
    dedup_group_id: Mapped[Optional[str]] = mapped_column(String(50))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    officers: Mapped[list["Officer"]] = relationship(back_populates="company", cascade="all, delete-orphan")
    pscs: Mapped[list["PSC"]] = relationship(back_populates="company", cascade="all, delete-orphan")
    financials: Mapped[list["Financial"]] = relationship(back_populates="company", cascade="all, delete-orphan")
    filings: Mapped[list["Filing"]] = relationship(back_populates="company", cascade="all, delete-orphan")
    charges: Mapped[list["Charge"]] = relationship(back_populates="company", cascade="all, delete-orphan")
    narratives: Mapped[list["Narrative"]] = relationship(back_populates="company", cascade="all, delete-orphan")


class Officer(Base):
    __tablename__ = "officers"
    __table_args__ = (UniqueConstraint("company_id", "officer_id"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    company_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("companies.id"), nullable=False)
    officer_id: Mapped[str] = mapped_column(String(200), nullable=False)
    name: Mapped[Optional[str]] = mapped_column(Text)
    role: Mapped[Optional[str]] = mapped_column(String(100))
    appointed_on: Mapped[Optional[date]] = mapped_column()
    resigned_on: Mapped[Optional[date]] = mapped_column()
    nationality: Mapped[Optional[str]] = mapped_column(String(100))
    occupation: Mapped[Optional[str]] = mapped_column(Text)
    dob_month: Mapped[Optional[int]] = mapped_column(Integer)
    dob_year: Mapped[Optional[int]] = mapped_column(Integer)

    company: Mapped["Company"] = relationship(back_populates="officers")


class PSC(Base):
    __tablename__ = "pscs"
    __table_args__ = (UniqueConstraint("company_id", "psc_id"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    company_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("companies.id"), nullable=False)
    psc_id: Mapped[str] = mapped_column(String(200), nullable=False)
    name: Mapped[Optional[str]] = mapped_column(Text)
    kind: Mapped[Optional[str]] = mapped_column(String(100))
    natures_of_control: Mapped[Optional[list]] = mapped_column(JSONB)
    ownership_band: Mapped[Optional[str]] = mapped_column(String(50))
    notified_on: Mapped[Optional[date]] = mapped_column()

    company: Mapped["Company"] = relationship(back_populates="pscs")


class Financial(Base):
    __tablename__ = "financials"
    __table_args__ = (UniqueConstraint("company_id", "period_end_date", "is_consolidated"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    company_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("companies.id"), nullable=False)
    period_end_date: Mapped[Optional[date]] = mapped_column()
    period_start_date: Mapped[Optional[date]] = mapped_column()
    filing_date: Mapped[Optional[date]] = mapped_column()
    data_quality: Mapped[Optional[str]] = mapped_column(Enum(DataQuality))
    currency: Mapped[Optional[str]] = mapped_column(String(3))
    is_consolidated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_comparative: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    extraction_source: Mapped[Optional[str]] = mapped_column(String(20), server_default="ixbrl")

    # ── Income Statement ───────────────────────────────────────────────────────
    revenue: Mapped[Optional[float]] = mapped_column(Float)
    cost_of_sales: Mapped[Optional[float]] = mapped_column(Float)
    gross_profit: Mapped[Optional[float]] = mapped_column(Float)
    distribution_costs: Mapped[Optional[float]] = mapped_column(Float)
    admin_expenses: Mapped[Optional[float]] = mapped_column(Float)
    other_operating_income: Mapped[Optional[float]] = mapped_column(Float)
    operating_profit: Mapped[Optional[float]] = mapped_column(Float)
    finance_income: Mapped[Optional[float]] = mapped_column(Float)
    finance_costs: Mapped[Optional[float]] = mapped_column(Float)
    profit_before_tax: Mapped[Optional[float]] = mapped_column(Float)
    tax_expense: Mapped[Optional[float]] = mapped_column(Float)
    profit_after_tax: Mapped[Optional[float]] = mapped_column(Float)
    exceptional_items: Mapped[Optional[float]] = mapped_column(Float)
    depreciation: Mapped[Optional[float]] = mapped_column(Float)
    amortisation: Mapped[Optional[float]] = mapped_column(Float)
    employee_costs: Mapped[Optional[float]] = mapped_column(Float)
    dividends: Mapped[Optional[float]] = mapped_column(Float)

    # ── Balance Sheet: Non-current assets ─────────────────────────────────────
    intangible_assets: Mapped[Optional[float]] = mapped_column(Float)
    goodwill: Mapped[Optional[float]] = mapped_column(Float)
    tangible_fixed_assets: Mapped[Optional[float]] = mapped_column(Float)
    right_of_use_assets: Mapped[Optional[float]] = mapped_column(Float)
    investment_properties: Mapped[Optional[float]] = mapped_column(Float)
    investments_fixed: Mapped[Optional[float]] = mapped_column(Float)
    total_fixed_assets: Mapped[Optional[float]] = mapped_column(Float)

    # ── Balance Sheet: Current assets ─────────────────────────────────────────
    inventories: Mapped[Optional[float]] = mapped_column(Float)
    trade_receivables: Mapped[Optional[float]] = mapped_column(Float)
    other_receivables: Mapped[Optional[float]] = mapped_column(Float)
    cash: Mapped[Optional[float]] = mapped_column(Float)
    short_term_investments: Mapped[Optional[float]] = mapped_column(Float)
    total_current_assets: Mapped[Optional[float]] = mapped_column(Float)

    # ── Balance Sheet: Totals ─────────────────────────────────────────────────
    total_assets: Mapped[Optional[float]] = mapped_column(Float)

    # ── Balance Sheet: Current liabilities ────────────────────────────────────
    trade_payables: Mapped[Optional[float]] = mapped_column(Float)
    other_payables: Mapped[Optional[float]] = mapped_column(Float)
    accruals_deferred_income: Mapped[Optional[float]] = mapped_column(Float)
    short_term_borrowings: Mapped[Optional[float]] = mapped_column(Float)
    current_tax_liability: Mapped[Optional[float]] = mapped_column(Float)
    total_current_liabilities: Mapped[Optional[float]] = mapped_column(Float)

    # ── Balance Sheet: Non-current liabilities ────────────────────────────────
    long_term_borrowings: Mapped[Optional[float]] = mapped_column(Float)
    lease_liabilities_noncurrent: Mapped[Optional[float]] = mapped_column(Float)
    provisions: Mapped[Optional[float]] = mapped_column(Float)
    pension_obligations: Mapped[Optional[float]] = mapped_column(Float)
    deferred_tax: Mapped[Optional[float]] = mapped_column(Float)
    total_noncurrent_liabilities: Mapped[Optional[float]] = mapped_column(Float)

    # ── Balance Sheet: Equity ─────────────────────────────────────────────────
    total_liabilities: Mapped[Optional[float]] = mapped_column(Float)
    net_assets: Mapped[Optional[float]] = mapped_column(Float)
    share_capital: Mapped[Optional[float]] = mapped_column(Float)
    share_premium: Mapped[Optional[float]] = mapped_column(Float)
    retained_earnings: Mapped[Optional[float]] = mapped_column(Float)
    other_reserves: Mapped[Optional[float]] = mapped_column(Float)
    total_equity: Mapped[Optional[float]] = mapped_column(Float)
    minority_interest: Mapped[Optional[float]] = mapped_column(Float)

    # ── Cash Flow Statement ────────────────────────────────────────────────────
    cash_from_operations: Mapped[Optional[float]] = mapped_column(Float)
    tax_paid: Mapped[Optional[float]] = mapped_column(Float)
    net_cash_operating: Mapped[Optional[float]] = mapped_column(Float)
    capex_ppe: Mapped[Optional[float]] = mapped_column(Float)
    capex_intangibles: Mapped[Optional[float]] = mapped_column(Float)
    proceeds_disposal_ppe: Mapped[Optional[float]] = mapped_column(Float)
    acquisitions: Mapped[Optional[float]] = mapped_column(Float)
    investment_income_received: Mapped[Optional[float]] = mapped_column(Float)
    net_cash_investing: Mapped[Optional[float]] = mapped_column(Float)
    proceeds_borrowings: Mapped[Optional[float]] = mapped_column(Float)
    repayment_borrowings: Mapped[Optional[float]] = mapped_column(Float)
    dividends_paid_cf: Mapped[Optional[float]] = mapped_column(Float)
    lease_payments: Mapped[Optional[float]] = mapped_column(Float)
    net_cash_financing: Mapped[Optional[float]] = mapped_column(Float)
    net_change_cash: Mapped[Optional[float]] = mapped_column(Float)
    opening_cash: Mapped[Optional[float]] = mapped_column(Float)
    closing_cash: Mapped[Optional[float]] = mapped_column(Float)

    # ── Supplementary ─────────────────────────────────────────────────────────
    employee_count: Mapped[Optional[float]] = mapped_column(Float)
    director_remuneration: Mapped[Optional[float]] = mapped_column(Float)
    audit_fees: Mapped[Optional[float]] = mapped_column(Float)

    # ── Derived metrics (single-row) ──────────────────────────────────────────
    gross_margin_pct: Mapped[Optional[float]] = mapped_column(Float)
    operating_margin_pct: Mapped[Optional[float]] = mapped_column(Float)
    net_margin_pct: Mapped[Optional[float]] = mapped_column(Float)
    ebitda: Mapped[Optional[float]] = mapped_column(Float)
    ebitda_margin: Mapped[Optional[float]] = mapped_column(Float)
    return_on_assets: Mapped[Optional[float]] = mapped_column(Float)
    return_on_equity: Mapped[Optional[float]] = mapped_column(Float)
    total_capex: Mapped[Optional[float]] = mapped_column(Float)
    fcf: Mapped[Optional[float]] = mapped_column(Float)
    fcf_fallback: Mapped[Optional[float]] = mapped_column(Float)
    cash_conversion: Mapped[Optional[float]] = mapped_column(Float)
    capex_to_revenue: Mapped[Optional[float]] = mapped_column(Float)
    net_debt: Mapped[Optional[float]] = mapped_column(Float)
    net_debt_to_ebitda: Mapped[Optional[float]] = mapped_column(Float)
    current_ratio: Mapped[Optional[float]] = mapped_column(Float)
    quick_ratio: Mapped[Optional[float]] = mapped_column(Float)
    debt_to_equity: Mapped[Optional[float]] = mapped_column(Float)
    interest_cover: Mapped[Optional[float]] = mapped_column(Float)
    asset_turnover: Mapped[Optional[float]] = mapped_column(Float)
    revenue_per_employee: Mapped[Optional[float]] = mapped_column(Float)
    profit_per_employee: Mapped[Optional[float]] = mapped_column(Float)

    # ── Derived metrics (cross-period; stored on the more recent row) ─────────
    revenue_yoy_growth: Mapped[Optional[float]] = mapped_column(Float)
    profit_yoy_growth: Mapped[Optional[float]] = mapped_column(Float)
    ebitda_yoy_growth: Mapped[Optional[float]] = mapped_column(Float)
    revenue_cagr_3yr: Mapped[Optional[float]] = mapped_column(Float)
    revenue_cagr_5yr: Mapped[Optional[float]] = mapped_column(Float)

    # ── Validation ────────────────────────────────────────────────────────────
    validation_warnings: Mapped[Optional[dict]] = mapped_column(JSONB)

    company: Mapped["Company"] = relationship(back_populates="financials")


class Filing(Base):
    __tablename__ = "filings"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    company_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("companies.id"), nullable=False)
    filing_type: Mapped[Optional[str]] = mapped_column(String(50))
    filing_date: Mapped[Optional[date]] = mapped_column()
    description: Mapped[Optional[str]] = mapped_column(Text)
    document_url: Mapped[Optional[str]] = mapped_column(Text)
    local_file_path: Mapped[Optional[str]] = mapped_column(Text)
    filing_format: Mapped[Optional[str]] = mapped_column(Enum(FilingFormat))

    company: Mapped["Company"] = relationship(back_populates="filings")


class Charge(Base):
    __tablename__ = "charges"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    company_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("companies.id"), nullable=False)
    charge_code: Mapped[Optional[str]] = mapped_column(String(100))
    status: Mapped[Optional[str]] = mapped_column(String(50))
    lender: Mapped[Optional[str]] = mapped_column(Text)
    created_on: Mapped[Optional[date]] = mapped_column()
    delivered_on: Mapped[Optional[date]] = mapped_column()
    description: Mapped[Optional[str]] = mapped_column(Text)

    company: Mapped["Company"] = relationship(back_populates="charges")


class Narrative(Base):
    __tablename__ = "narratives"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    company_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("companies.id"), nullable=False)
    filing_date: Mapped[Optional[date]] = mapped_column()
    section_type: Mapped[Optional[str]] = mapped_column(Enum(NarrativeSectionType))
    text_content: Mapped[Optional[str]] = mapped_column(Text)
    embedding_id: Mapped[Optional[int]] = mapped_column(BigInteger)

    company: Mapped["Company"] = relationship(back_populates="narratives")


class IngestionJob(Base):
    __tablename__ = "ingestion_jobs"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    job_type: Mapped[str] = mapped_column(Enum(JobType), nullable=False)
    parameters: Mapped[Optional[dict]] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(Enum(JobStatus), default=JobStatus.pending, nullable=False)
    total_companies: Mapped[Optional[int]] = mapped_column(Integer)
    processed_count: Mapped[int] = mapped_column(Integer, default=0)
    failed_count: Mapped[int] = mapped_column(Integer, default=0)
    started_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    error_log: Mapped[Optional[list]] = mapped_column(JSONB)


class IngestionMetadata(Base):
    __tablename__ = "ingestion_metadata"
    __table_args__ = (UniqueConstraint("key"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    key: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    value: Mapped[Optional[str]] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class TagAudit(Base):
    __tablename__ = "tag_audit"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    company_number: Mapped[Optional[str]] = mapped_column(String(20))
    filing_date: Mapped[Optional[date]] = mapped_column()
    raw_tag_name: Mapped[Optional[str]] = mapped_column(Text)
    mapped_to_field: Mapped[Optional[str]] = mapped_column(String(100))
    context_period: Mapped[Optional[str]] = mapped_column(String(50))


class PdfExtractionLog(Base):
    __tablename__ = "pdf_extraction_log"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    company_number: Mapped[Optional[str]] = mapped_column(String(20), index=True)
    filing_date: Mapped[Optional[date]] = mapped_column()
    attempted_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    success: Mapped[bool] = mapped_column(Boolean, nullable=False)
    detected_unit: Mapped[Optional[str]] = mapped_column(String(20))
    validation_warnings: Mapped[Optional[list]] = mapped_column(JSONB)
    error_message: Mapped[Optional[str]] = mapped_column(Text)


# ─── DB helpers ───────────────────────────────────────────────────────────────

async def get_session() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        yield session


async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
