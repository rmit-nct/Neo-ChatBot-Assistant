"""Verify hosted AI settings. An explicit live test uses only a fictional club fact."""

import argparse
import asyncio

import openai

from app.core.config import get_settings
from app.schemas.chat import ChatRequest
from app.services import llm, rag


class SyntheticStore:
    """An in-memory source for the query test. No database credentials are needed."""

    async def match_chunks(self, vector, **kwargs):
        return [
            {
                "document_id": "demo",
                "title": "Example club timetable",
                "section": "Workshops",
                "content": "NCT's fictional test workshop is held in room Cedar 42.",
            }
        ]


async def probe() -> None:
    settings = get_settings()
    if (
        settings.openrouter_allow_paid
        or settings.openrouter_base_url.rstrip("/") != "https://openrouter.ai/api/v1"
        or not settings.openrouter_api_key.strip()
    ):
        raise llm.ModelUnavailable("Expected a key, official API URL and disabled paid access.")
    llm.check_model(settings.openrouter_chat_model)
    llm.check_model(settings.openrouter_embedding_model)
    result = await rag.answer(
        ChatRequest(question="Which room hosts NCT's fictional test workshop?"), SyntheticStore()
    )
    if not result.citations or "cedar 42" not in result.answer.casefold():
        raise llm.ModelUnavailable("The synthetic answer or citation was missing.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true", help="Use free quota for a synthetic query")
    args = parser.parse_args()
    settings = get_settings()
    print("OpenRouter key present", bool(settings.openrouter_api_key.strip()))
    print("Paid models enabled", settings.openrouter_allow_paid)
    print("Strict JSON requested", settings.openrouter_structured_outputs)
    print("Supabase configured", bool(settings.supabase_url and settings.supabase_service_role_key))
    try:
        llm.check_model(settings.openrouter_chat_model)
        llm.check_model(settings.openrouter_embedding_model)
        if args.live:
            asyncio.run(probe())
            print("Verified a live query embedding, synthetic answer and citation.")
        else:
            print("Configuration only. No model or database calls.")
    except llm.ModelUnavailable as exc:
        parser.error(str(exc))
    except openai.APIStatusError as exc:
        parser.error(
            f"Provider returned HTTP {exc.status_code}. Check key, quota and availability."
        )
    except openai.APIError:
        parser.error("Provider unavailable. Check network and provider settings.")


if __name__ == "__main__":
    main()
