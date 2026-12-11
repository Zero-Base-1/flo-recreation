from fastapi import APIRouter
from pydantic import BaseModel
from app.services.llm_provider import get_llm_provider
from app.services.symptom_checker import SymptomCheckerReport, analyze_symptom_patterns

router = APIRouter(prefix="/v1/assistant", tags=["assistant"])


class AssistantChatRequest(BaseModel):
    message: str
    cycle_phase: str = "follicular"
    cycle_day: int = 1
    recent_symptoms: list[str] = []
    provider_override: str | None = None  # gemini | ollama | offline


class AssistantChatResponse(BaseModel):
    reply: str
    provider_used: str


class SymptomCheckerRequest(BaseModel):
    cycle_lengths: list[int] = []
    daily_logs: list[dict] = []


@router.post("/chat", response_model=AssistantChatResponse)
async def assistant_chat(body: AssistantChatRequest) -> AssistantChatResponse:
    provider = get_llm_provider(body.provider_override)
    context = (
        f"Current phase: {body.cycle_phase} (cycle day {body.cycle_day}); "
        f"Recent symptoms: {', '.join(body.recent_symptoms) if body.recent_symptoms else 'none logged'}."
    )
    reply = await provider.generate_reply(body.message, context)
    return AssistantChatResponse(reply=reply, provider_used=provider.provider_name)


@router.post("/symptom-checker", response_model=SymptomCheckerReport)
async def run_symptom_checker(body: SymptomCheckerRequest) -> SymptomCheckerReport:
    return analyze_symptom_patterns(body.cycle_lengths, body.daily_logs)
