from __future__ import annotations

from abc import ABC, abstractmethod
import httpx
from app.config import settings

SYSTEM_PROMPT = (
    "You are a supportive, evidence-based women's health assistant inside a cycle-tracking app. "
    "Provide clear, empathetic educational explanations grounded in the user's cycle phase and logged symptoms. "
    "NEVER diagnose medical conditions or prescribe treatments. Always include a brief reminder to consult "
    "a healthcare professional for medical advice, and advise urgent care for red-flag symptoms "
    "(e.g., soaking a pad/tampon every hour for 2+ hours, severe sudden pelvic pain, fainting, or fever)."
)


class LLMProvider(ABC):
    provider_name: str

    @abstractmethod
    async def generate_reply(self, user_message: str, context_summary: str) -> str:
        ...


class GeminiProvider(LLMProvider):
    provider_name = "gemini"

    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    async def generate_reply(self, user_message: str, context_summary: str) -> str:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=self.api_key)
        prompt = f"User cycle context:\n{context_summary}\n\nUser question:\n{user_message}"
        response = client.models.generate_content(
            model=self.model,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                temperature=0.4,
            ),
        )
        return response.text or "I couldn't generate a response right now. Please try again."


class LocalOpenAICompatibleProvider(LLMProvider):
    """Supports Ollama (/v1/chat/completions), LM Studio, or any OpenAI-compatible local LLM."""

    provider_name = "ollama"

    def __init__(self, base_url: str, model: str, api_key: str = "ollama") -> None:
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.api_key = api_key

    async def generate_reply(self, user_message: str, context_summary: str) -> str:
        url = f"{self.base_url}/chat/completions"
        payload = {
            "model": self.model,
            "temperature": 0.4,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": f"User cycle context:\n{context_summary}\n\nUser question:\n{user_message}",
                },
            ],
        }
        headers = {"Authorization": f"Bearer {self.api_key}"}
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, json=payload, headers=headers)
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"]


class OfflineRuleProvider(LLMProvider):
    provider_name = "offline"

    async def generate_reply(self, user_message: str, context_summary: str) -> str:
        q = user_message.lower()
        if any(k in q for k in ("fertile", "ovulat", "pregnant", "conceive")):
            core = (
                "Your fertile window spans the days leading up to and including estimated ovulation. "
                "Logging LH test strips, basal body temperature (BBT), and cervical mucus improves precision."
            )
        elif any(k in q for k in ("cramp", "pain", "pms", "mood", "bloat")):
            core = (
                "Cramps, bloating, and mood shifts are common during the late luteal and menstrual phases "
                "due to prostaglandin and progesterone changes. Gentle heat, hydration, and rest can help."
            )
        elif any(k in q for k in ("late", "miss", "irregular", "delay")):
            core = (
                "Cycle lengths naturally vary by a few days due to stress, sleep, travel, or illness. "
                "If a period is significantly delayed or you suspect pregnancy, consider a home test or clinician visit."
            )
        else:
            core = (
                "Based on your current cycle tracking data, keep logging daily symptoms and period dates "
                "so predictions continue adapting to your personal rhythm."
            )

        return (
            f"{core}\n\n"
            f"Context used: {context_summary}\n\n"
            "Note: This is educational information, not medical advice. Consult a clinician for personal medical guidance."
        )


def get_llm_provider(override: str | None = None) -> LLMProvider:
    choice = (override or settings.llm_provider).lower()
    if choice == "gemini" and settings.gemini_api_key:
        return GeminiProvider(api_key=settings.gemini_api_key, model=settings.gemini_model)
    if choice in ("ollama", "local"):
        return LocalOpenAICompatibleProvider(
            base_url=settings.llm_base_url,
            model=settings.llm_model,
            api_key=settings.llm_api_key,
        )
    return OfflineRuleProvider()
