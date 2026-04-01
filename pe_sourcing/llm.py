"""
Shared LLM singleton.

Loads the GGUF model once at process startup and reuses it for both RAG
and the /chat endpoint. At ~6-7 GB resident memory for Mistral 7B Q4_K_M,
loading twice would exhaust RAM on a 16 GB machine.

CPU-only inference — compile llama-cpp-python WITHOUT CUDA/Metal flags.
  pip install llama-cpp-python
"""

import logging
import os

logger = logging.getLogger(__name__)

_instance = None


def get_llm():
    global _instance
    if _instance is None:
        from llama_cpp import Llama

        from config import CFG

        if not os.path.exists(CFG.LLM_MODEL_PATH):
            raise FileNotFoundError(
                f"GGUF model not found at {CFG.LLM_MODEL_PATH}. "
                "Download Mistral 7B Instruct v0.2 Q4_K_M and set LLM_MODEL_PATH in .env"
            )

        logger.info("Loading LLM from %s …", CFG.LLM_MODEL_PATH)
        _instance = Llama(
            model_path=CFG.LLM_MODEL_PATH,
            n_ctx=CFG.LLM_CONTEXT_LENGTH,
            n_threads=os.cpu_count(),
            verbose=False,
        )
        logger.info("LLM loaded.")

    return _instance


def is_loaded() -> bool:
    return _instance is not None
