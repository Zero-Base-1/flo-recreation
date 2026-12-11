from fastapi import APIRouter
from app.bdui.onboarding_schema import BduiOnboardingFlow, get_onboarding_flow

router = APIRouter(prefix="/v1/bdui", tags=["bdui"])


@router.get("/onboarding", response_model=BduiOnboardingFlow)
async def fetch_onboarding_flow() -> BduiOnboardingFlow:
    return get_onboarding_flow()
