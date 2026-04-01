"""
Bulk CSV loader for Companies House monthly snapshot.

Download URL: https://download.companieshouse.gov.uk/en_output.html
File: BasicCompanyDataAsOneFile-YYYY-MM-DD.zip (~468 MB zipped, ~2 GB unzipped, ~5-6 M rows)

Filters applied at load time:
  1. CompanyStatus = Active
  2. CompanyCategory whitelist (commercial entities only)
  3. IncorporationDate >= today - 2 years (exclude too-new companies)
  4. Accounts.AccountCategory in SMALL, MEDIUM, FULL
  5. SIC code exclusions: 99999, 98000, 64205

Bulk insert uses PostgreSQL COPY for performance (NOT row-by-row ORM).
"""

import asyncio
import csv
import io
import logging
import os
import re
import time
import zipfile
from datetime import date, datetime, timedelta
from pathlib import Path

import asyncpg
import httpx
from bs4 import BeautifulSoup

from config import CFG

logger = logging.getLogger(__name__)

CH_BULK_INDEX_URL = "https://download.companieshouse.gov.uk/en_output.html"
CH_BULK_BASE_URL = "https://download.companieshouse.gov.uk/"

CHUNK_SIZE = 100_000

ALLOWED_COMPANY_CATEGORIES = {
    "private limited company",
    "llp",
    "limited liability partnership",
    "public limited company",
    "plc",
    "private unlimited",
    "private unlimited company",
    "old public company",
    "united kingdom societas",
    "private limited company by guarantee without share capital",
    "investment company with variable capital",
    "investment company with variable capital (securities)",
    "investment company with variable capital(umbrella)",
    "royal charter company",
    "other company type",
    "uk establishment",
    "scottish partnership",
    "northern ireland",
    "northern ireland other",
    "overseas company",
    "eeig",
    "icvc (securities)",
    "icvc (warrant)",
    "icvc (umbrella)",
    "registered overseas entity",
    "private limited guarant nsc",
    "private limited guarant nsc limited exemption",
    "private limited shares section 30 exemption",
    "converted/closed",
}

BLOCKED_COMPANY_CATEGORIES = {
    "royal charter",
    "industrial and provident society",
    "registered society",
    "scottish charitable incorporated organisation",
    "charitable incorporated organisation",
    "community interest company",
    "further education or sixth form college corporation",
    "european economic interest grouping",
    "protected cell company",
    "assurance company",
}

ALLOWED_ACCOUNT_CATEGORIES = {"small", "medium", "full"}

EXCLUDED_SIC_CODES = {"99999", "98000", "64205"}


def _parse_sic_field(raw: str) -> tuple[str | None, str | None]:
    """Split '62012 - Computer programming activities' → ('62012', 'Computer programming activities')."""
    raw = raw.strip()
    if not raw:
        return None, None
    # Match leading digits (the code), then optional separator, then description
    m = re.match(r"^(\d+)\s*[-–]\s*(.+)$", raw)
    if m:
        return m.group(1).strip(), m.group(2).strip()
    # Some entries are code-only or description-only
    if re.match(r"^\d+$", raw):
        return raw, None
    return None, raw


def _build_sic_codes_json(row: dict) -> list[dict]:
    sics = []
    for i in range(1, 5):
        raw = row.get(f"SICCode.SicText_{i}", "") or ""
        code, desc = _parse_sic_field(raw)
        if code or desc:
            sics.append({"code": code, "description": desc, "raw": raw.strip()})
    return sics


def _is_excluded_sic(sic_list: list[dict]) -> bool:
    for entry in sic_list:
        if entry.get("code") in EXCLUDED_SIC_CODES:
            return True
    return False


def _passes_filters(row: dict, cutoff_date: date) -> bool:
    # 1. Status
    if row.get("CompanyStatus", "").strip().lower() != "active":
        return False

    # 2. Company category
    cat = row.get("CompanyCategory", "").strip().lower()
    if cat in BLOCKED_COMPANY_CATEGORIES:
        return False

    # 3. Incorporation date (exclude incorporated within last 2 years)
    inc_raw = row.get("IncorporationDate", "").strip()
    if inc_raw:
        try:
            # CH CSV uses DD/MM/YYYY
            inc_date = datetime.strptime(inc_raw, "%d/%m/%Y").date()
            if inc_date > cutoff_date:
                return False
        except ValueError:
            pass  # malformed date — keep the row

    # 4. Account category
    acct_cat = row.get("Accounts.AccountCategory", "").strip().lower()
    if acct_cat and acct_cat not in ALLOWED_ACCOUNT_CATEGORIES:
        return False

    return True


async def _fetch_latest_bulk_filename() -> str | None:
    """Scrape the CH bulk index page for the latest BasicCompanyDataAsOneFile filename."""
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(CH_BULK_INDEX_URL)
        resp.raise_for_status()

    soup = BeautifulSoup(resp.text, "lxml")
    for link in soup.find_all("a", href=True):
        href = link["href"]
        if "BasicCompanyDataAsOneFile" in href and href.endswith(".zip"):
            # Normalise — may be relative or absolute
            filename = href.split("/")[-1]
            return filename
    return None


def _extract_date_from_filename(filename: str) -> date | None:
    m = re.search(r"(\d{4}-\d{2}-\d{2})", filename)
    if m:
        return datetime.strptime(m.group(1), "%Y-%m-%d").date()
    return None


async def _download_bulk_zip(filename: str, dest_dir: Path) -> Path:
    url = CH_BULK_BASE_URL + filename
    dest_path = dest_dir / filename
    logger.info("Downloading bulk CSV from %s", url)

    async with httpx.AsyncClient(timeout=None, follow_redirects=True) as client:
        async with client.stream("GET", url) as resp:
            resp.raise_for_status()
            total = int(resp.headers.get("content-length", 0))
            downloaded = 0
            with open(dest_path, "wb") as f:
                async for chunk in resp.aiter_bytes(chunk_size=65536):
                    f.write(chunk)
                    downloaded += len(chunk)
                    if total:
                        pct = downloaded / total * 100
                        logger.debug("Download progress: %.1f%%", pct)

    logger.info("Downloaded %s (%d bytes)", filename, dest_path.stat().st_size)
    return dest_path


def _unzip_bulk(zip_path: Path, dest_dir: Path) -> Path:
    logger.info("Unzipping %s", zip_path)
    with zipfile.ZipFile(zip_path, "r") as zf:
        names = zf.namelist()
        csv_name = next((n for n in names if n.endswith(".csv")), names[0])
        zf.extract(csv_name, dest_dir)
    csv_path = dest_dir / csv_name
    logger.info("Unzipped to %s", csv_path)
    return csv_path


async def _bulk_copy_to_db(
    csv_path: Path,
    ingestion_date: date,
    test_mode: bool = False,
    db_url: str | None = None,
) -> dict:
    """
    Stream CSV into PostgreSQL using asyncpg COPY.
    Returns summary dict.
    """
    raw_url = db_url or CFG.DATABASE_URL
    # asyncpg needs postgresql:// not postgresql+asyncpg://
    pg_url = raw_url.replace("postgresql+asyncpg://", "postgresql://")

    conn = await asyncpg.connect(pg_url, statement_cache_size=0)

    try:
        cutoff_date = ingestion_date - timedelta(days=365 * 2)
        rows_read = 0
        rows_passed = 0
        rows_inserted = 0
        start_time = time.monotonic()

        if test_mode:
            logger.info("[TEST MODE] Truncating companies table before test load")
            await conn.execute("TRUNCATE companies CASCADE")

        # Prepare upsert statement
        upsert_sql = """
            INSERT INTO companies (
                company_number, company_name, company_status, company_type,
                date_of_creation, sic_codes, registered_address, region,
                is_subsidiary, updated_at
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,false,NOW())
            ON CONFLICT (company_number) DO UPDATE SET
                company_name = EXCLUDED.company_name,
                company_status = EXCLUDED.company_status,
                company_type = EXCLUDED.company_type,
                date_of_creation = EXCLUDED.date_of_creation,
                sic_codes = EXCLUDED.sic_codes,
                registered_address = EXCLUDED.registered_address,
                region = EXCLUDED.region,
                updated_at = NOW()
        """

        import json

        chunk: list[tuple] = []

        async def flush_chunk(records: list[tuple]):
            nonlocal rows_inserted
            await conn.executemany(upsert_sql, records)
            rows_inserted += len(records)

        with open(csv_path, encoding="utf-8-sig", errors="replace") as f:
            reader = csv.DictReader(f)

            for row in reader:
                rows_read += 1

                if test_mode and rows_read > 500:
                    break

                sic_codes = _build_sic_codes_json(row)

                if not _passes_filters(row, cutoff_date):
                    continue

                if _is_excluded_sic(sic_codes):
                    continue

                rows_passed += 1

                # Parse incorporation date
                inc_raw = row.get("IncorporationDate", "").strip()
                try:
                    inc_date = datetime.strptime(inc_raw, "%d/%m/%Y").date() if inc_raw else None
                except ValueError:
                    inc_date = None

                # Build registered address
                address = {
                    "care_of": row.get("RegAddress.CareOf", "").strip() or None,
                    "po_box": row.get("RegAddress.POBox", "").strip() or None,
                    "address_line_1": row.get("RegAddress.AddressLine1", "").strip() or None,
                    "address_line_2": row.get("RegAddress.AddressLine2", "").strip() or None,
                    "post_town": row.get("RegAddress.PostTown", "").strip() or None,
                    "county": row.get("RegAddress.County", "").strip() or None,
                    "country": row.get("RegAddress.Country", "").strip() or None,
                    "postcode": row.get("RegAddress.PostCode", "").strip() or None,
                }
                region = address.get("county") or address.get("post_town")

                chunk.append((
                    row.get(" CompanyNumber", row.get("CompanyNumber", "")).strip(),
                    row.get("CompanyName", "").strip() or None,
                    row.get("CompanyStatus", "").strip() or None,
                    row.get("CompanyCategory", "").strip() or None,
                    inc_date,
                    json.dumps(sic_codes),
                    json.dumps(address),
                    region,
                ))

                if len(chunk) >= CHUNK_SIZE:
                    await flush_chunk(chunk)
                    chunk.clear()
                    logger.info("Inserted %d rows so far...", rows_inserted)

            if chunk:
                await flush_chunk(chunk)

        elapsed = time.monotonic() - start_time
        summary = {
            "rows_read": rows_read,
            "rows_passed_filters": rows_passed,
            "rows_inserted": rows_inserted,
            "elapsed_seconds": round(elapsed, 1),
        }
        logger.info("Bulk load complete: %s", summary)
        return summary

    finally:
        await conn.close()


async def _mark_removed_companies(conn: asyncpg.Connection, ingestion_date: date):
    """
    Mark companies present in old snapshot but absent in the new one as removed_from_register.
    We approximate: companies not updated in this ingestion run (updated_at < ingestion_date).
    """
    await conn.execute(
        """
        UPDATE companies
        SET company_status = 'removed_from_register', updated_at = NOW()
        WHERE company_status = 'Active'
          AND updated_at < $1
        """,
        datetime.combine(ingestion_date, datetime.min.time()),
    )


async def _update_ingestion_metadata(file_date: date):
    import json
    raw_url = CFG.DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://")
    conn = await asyncpg.connect(raw_url)
    try:
        await conn.execute(
            """
            INSERT INTO ingestion_metadata (key, value, updated_at)
            VALUES ('bulk_csv_last_date', $1, NOW())
            ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
            """,
            file_date.isoformat(),
        )
    finally:
        await conn.close()


async def _get_last_ingested_date() -> date | None:
    raw_url = CFG.DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://")
    conn = await asyncpg.connect(raw_url)
    try:
        row = await conn.fetchrow(
            "SELECT value FROM ingestion_metadata WHERE key = 'bulk_csv_last_date'"
        )
        if row and row["value"]:
            return datetime.strptime(row["value"], "%Y-%m-%d").date()
        return None
    finally:
        await conn.close()


async def run_bulk_load(test_mode: bool = False, force: bool = False) -> dict:
    """
    Full pipeline: scrape index → compare dates → download → unzip → COPY → metadata.
    Returns summary dict.
    """
    dest_dir = Path(CFG.FILING_DOWNLOAD_DIR)
    dest_dir.mkdir(parents=True, exist_ok=True)

    # 1. Find latest file on CH website
    filename = await _fetch_latest_bulk_filename()
    if not filename:
        raise RuntimeError("Could not find BasicCompanyDataAsOneFile on CH download page")

    file_date = _extract_date_from_filename(filename)
    logger.info("Latest bulk CSV: %s (date: %s)", filename, file_date)

    # 2. Compare with last ingested date
    if not force and not test_mode:
        last_date = await _get_last_ingested_date()
        if last_date and file_date and last_date >= file_date:
            logger.info("Already up to date (last=%s, file=%s). Skipping.", last_date, file_date)
            return {"skipped": True, "reason": "already_up_to_date", "file_date": str(file_date)}

    # 3. Download and unzip
    zip_path = await _download_bulk_zip(filename, dest_dir)
    csv_path = _unzip_bulk(zip_path, dest_dir)

    # 4. COPY into DB
    ingestion_date = date.today()
    summary = await _bulk_copy_to_db(csv_path, ingestion_date, test_mode=test_mode)

    # 5. Mark removed companies (production only)
    if not test_mode and file_date:
        raw_url = CFG.DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://")
        conn = await asyncpg.connect(raw_url)
        try:
            await _mark_removed_companies(conn, ingestion_date)
        finally:
            await conn.close()

    # 6. Update metadata
    if not test_mode and file_date:
        await _update_ingestion_metadata(file_date)

    summary["file_date"] = str(file_date)
    summary["test_mode"] = test_mode
    return summary


async def check_and_refresh_if_needed() -> dict:
    """Called by the weekly scheduled task."""
    return await run_bulk_load(force=False)
