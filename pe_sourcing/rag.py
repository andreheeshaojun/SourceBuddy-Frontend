"""
Local RAG pipeline.

Indexing:
  - Loads narrative text from narratives table
  - Chunks into ~512 token segments with 64 token overlap
  - Embeds with sentence-transformers/all-MiniLM-L6-v2 (CPU, local)
  - Stores in FAISS index, persisted to FAISS_INDEX_DIR
  - Maintains FAISS vector ID → (company_number, filing_date, section_type, chunk_index) mapping

Query:
  - Embeds query
  - FAISS top-k=5 similarity search
  - Retrieves source chunks
  - Passes chunks + query to get_llm()
  - Returns LLM answer + source references
"""

import json
import logging
import os
import pickle
from datetime import date
from pathlib import Path
from typing import Any

import numpy as np
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from config import CFG
from db import AsyncSessionLocal, Narrative
from llm import get_llm

logger = logging.getLogger(__name__)

CHUNK_TOKENS = 512
OVERLAP_TOKENS = 64
TOP_K = 5

SYSTEM_PROMPT = (
    "You are an analyst assistant. Answer ONLY from the provided context. "
    "If the context does not contain the answer, say 'Not found in filings.' "
    "Be concise. Return structured data where possible."
)


def _approx_token_count(text: str) -> int:
    return len(text) // 4  # rough approximation: 4 chars per token


def _chunk_text(text: str) -> list[str]:
    words = text.split()
    chunks = []
    step = max(1, CHUNK_TOKENS - OVERLAP_TOKENS)
    i = 0
    while i < len(words):
        chunk_words = words[i : i + CHUNK_TOKENS]
        chunks.append(" ".join(chunk_words))
        i += step
    return chunks


def _get_embedder():
    from sentence_transformers import SentenceTransformer

    return SentenceTransformer("all-MiniLM-L6-v2")


_embedder = None


def get_embedder():
    global _embedder
    if _embedder is None:
        logger.info("Loading sentence-transformers/all-MiniLM-L6-v2 …")
        _embedder = _get_embedder()
    return _embedder


class RAGIndex:
    def __init__(self):
        self.index = None
        # mapping: faiss_id (int) → dict with company_number, filing_date, section_type, chunk_index, text
        self.id_map: dict[int, dict] = {}
        self._index_path = Path(CFG.FAISS_INDEX_DIR) / "index.faiss"
        self._map_path = Path(CFG.FAISS_INDEX_DIR) / "id_map.pkl"

    def _ensure_dir(self):
        Path(CFG.FAISS_INDEX_DIR).mkdir(parents=True, exist_ok=True)

    def save(self):
        import faiss

        self._ensure_dir()
        if self.index is not None:
            faiss.write_index(self.index, str(self._index_path))
        with open(self._map_path, "wb") as f:
            pickle.dump(self.id_map, f)
        logger.info("FAISS index saved (%d vectors)", len(self.id_map))

    def load(self) -> bool:
        import faiss

        if not self._index_path.exists() or not self._map_path.exists():
            return False
        self.index = faiss.read_index(str(self._index_path))
        with open(self._map_path, "rb") as f:
            self.id_map = pickle.load(f)
        logger.info("FAISS index loaded (%d vectors)", len(self.id_map))
        return True

    async def build(self):
        import faiss

        embedder = get_embedder()
        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(
                    Narrative.id,
                    Narrative.text_content,
                    Narrative.filing_date,
                    Narrative.section_type,
                    Narrative.company_id,
                )
            )
            rows = result.fetchall()

        # We need company_number — join via company_id
        # Fetch company numbers separately for efficiency
        from db import Company
        async with AsyncSessionLocal() as session:
            companies_result = await session.execute(select(Company.id, Company.company_number))
            id_to_number = {row[0]: row[1] for row in companies_result.fetchall()}

        all_embeddings = []
        all_metadata = []

        for row in rows:
            narrative_id, text, filing_date, section_type, company_id = row
            if not text:
                continue
            company_number = id_to_number.get(company_id, "")
            chunks = _chunk_text(text)
            for i, chunk in enumerate(chunks):
                all_embeddings.append(chunk)
                all_metadata.append({
                    "company_number": company_number,
                    "filing_date": str(filing_date) if filing_date else None,
                    "section_type": str(section_type) if section_type else None,
                    "chunk_index": i,
                    "text": chunk,
                })

        if not all_embeddings:
            logger.warning("No narratives to index.")
            return

        logger.info("Embedding %d chunks …", len(all_embeddings))
        vectors = embedder.encode(all_embeddings, batch_size=64, show_progress_bar=True)
        vectors = np.array(vectors, dtype=np.float32)

        dim = vectors.shape[1]
        self.index = faiss.IndexFlatIP(dim)
        faiss.normalize_L2(vectors)
        self.index.add(vectors)

        self.id_map = {i: meta for i, meta in enumerate(all_metadata)}
        self.save()
        logger.info("RAG index built: %d vectors, dim=%d", len(all_metadata), dim)

    def query(self, question: str, company_number: str | None = None, k: int = TOP_K) -> dict:
        if self.index is None:
            if not self.load():
                return {"answer": "Index not built yet.", "sources": []}

        embedder = get_embedder()
        q_vec = embedder.encode([question], normalize_embeddings=True)
        q_vec = np.array(q_vec, dtype=np.float32)

        # Search top 2*k to allow post-filter
        search_k = k * 2 if company_number else k
        distances, indices = self.index.search(q_vec, search_k)

        sources = []
        for dist, idx in zip(distances[0], indices[0]):
            if idx < 0:
                continue
            meta = self.id_map.get(int(idx))
            if meta is None:
                continue
            if company_number and meta.get("company_number") != company_number:
                continue
            sources.append({**meta, "score": float(dist)})
            if len(sources) >= k:
                break

        if not sources:
            return {"answer": "Not found in filings.", "sources": []}

        context = "\n\n".join(
            f"[Source {i+1} — {s.get('company_number')} {s.get('section_type')} {s.get('filing_date')}]\n{s['text']}"
            for i, s in enumerate(sources)
        )

        prompt = f"{SYSTEM_PROMPT}\n\nContext:\n{context}\n\nQuestion: {question}\n\nAnswer:"

        llm = get_llm()
        response = llm(prompt, max_tokens=512, stop=["Question:", "\n\n"])
        answer = response["choices"][0]["text"].strip()

        return {
            "answer": answer,
            "sources": [
                {
                    "company_number": s.get("company_number"),
                    "filing_date": s.get("filing_date"),
                    "section_type": s.get("section_type"),
                    "chunk_index": s.get("chunk_index"),
                    "score": s.get("score"),
                }
                for s in sources
            ],
        }


# Singleton
rag_index = RAGIndex()
