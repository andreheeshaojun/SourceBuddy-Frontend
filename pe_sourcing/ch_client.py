"""
Async Companies House API client.
All requests go through the rate limiter. Retry on 429 / 5xx with
exponential backoff: 2s, 8s, 32s (3 attempts total).
"""

import asyncio
import logging
from typing import Any

import httpx

from config import CFG
from rate_limiter import rate_limiter

logger = logging.getLogger(__name__)

BASE_URL = "https://api.company-information.service.gov.uk"
RETRY_DELAYS = [2, 8, 32]


class CHClient:
    def __init__(self):
        self._client: httpx.AsyncClient | None = None

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                base_url=BASE_URL,
                auth=(CFG.CH_API_KEY, ""),
                timeout=30.0,
            )
        return self._client

    async def close(self):
        if self._client and not self._client.is_closed:
            await self._client.aclose()

    async def get(
        self,
        path: str,
        params: dict | None = None,
        headers: dict | None = None,
    ) -> Any:
        client = await self._get_client()
        last_exc: Exception | None = None

        for attempt, delay in enumerate([0] + RETRY_DELAYS):
            if attempt > 0:
                logger.warning("Retrying %s after %ss (attempt %d)", path, delay, attempt)
                await asyncio.sleep(delay)

            await rate_limiter.acquire()

            try:
                resp = await client.get(path, params=params, headers=headers)

                if resp.status_code == 404:
                    return None

                if resp.status_code == 429 or resp.status_code >= 500:
                    last_exc = httpx.HTTPStatusError(
                        f"HTTP {resp.status_code}", request=resp.request, response=resp
                    )
                    continue

                resp.raise_for_status()
                return resp.json()

            except httpx.HTTPStatusError as exc:
                last_exc = exc
                if exc.response.status_code not in (429,) and exc.response.status_code < 500:
                    raise

            except httpx.RequestError as exc:
                last_exc = exc

        raise RuntimeError(f"CH API request failed after retries: {path}") from last_exc

    # --- Convenience wrappers ---

    async def search_companies(self, query: str, start_index: int = 0, items_per_page: int = 100) -> dict:
        return await self.get(
            "/search/companies",
            params={"q": query, "start_index": start_index, "items_per_page": items_per_page},
        ) or {}

    async def get_company(self, number: str) -> dict | None:
        return await self.get(f"/company/{number}")

    async def get_officers(self, number: str, start_index: int = 0) -> dict:
        return await self.get(
            f"/company/{number}/officers",
            params={"start_index": start_index, "items_per_page": 100},
        ) or {}

    async def get_pscs(self, number: str, start_index: int = 0) -> dict:
        return await self.get(
            f"/company/{number}/persons-with-significant-control",
            params={"start_index": start_index, "items_per_page": 100},
        ) or {}

    async def get_filing_history(self, number: str, start_index: int = 0, category: str = "accounts") -> dict:
        return await self.get(
            f"/company/{number}/filing-history",
            params={"start_index": start_index, "items_per_page": 100, "category": category},
        ) or {}

    async def get_charges(self, number: str, start_index: int = 0) -> dict:
        return await self.get(
            f"/company/{number}/charges",
            params={"start_index": start_index, "items_per_page": 100},
        ) or {}

    async def get_insolvency(self, number: str) -> dict | None:
        return await self.get(f"/company/{number}/insolvency")

    async def download_document(self, document_metadata_url: str) -> bytes | None:
        """
        Fetch document metadata URL → get document link → download iXBRL (or PDF fallback).
        Returns raw bytes or None.
        """
        client = await self._get_client()

        # Step 1: fetch metadata to get the actual document URL
        await rate_limiter.acquire()
        meta_resp = await client.get(document_metadata_url)
        if meta_resp.status_code != 200:
            return None

        meta = meta_resp.json()
        doc_url = meta.get("links", {}).get("document")
        if not doc_url:
            return None

        # Step 2: request iXBRL first, fall back to whatever server returns
        await rate_limiter.acquire()
        doc_resp = await client.get(
            doc_url,
            headers={"Accept": "application/xhtml+xml,application/pdf;q=0.9"},
            follow_redirects=True,
        )
        if doc_resp.status_code != 200:
            return None

        return doc_resp.content


# Singleton
ch_client = CHClient()
