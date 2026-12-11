from datetime import date
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import get_db
from app.db.models import CyclePeriod, DailyLog
from app.ml.cycle_predictor import BiomarkerSignal, CyclePredictionResult, predict_cycle

router = APIRouter(prefix="/v1/predictions", tags=["predictions"])


class StatelessPredictRequest(BaseModel):
    period_starts: list[date]
    age_band: str | None = None
    typical_cycle_length: int | None = None
    biomarkers: list[dict] = []


@router.post("/stateless", response_model=CyclePredictionResult)
async def predict_stateless(body: StatelessPredictRequest) -> CyclePredictionResult:
    """Stateless prediction endpoint ideal for Anonymous Mode & OHTTP relay calls."""
    signals = [
        BiomarkerSignal(
            log_date=date.fromisoformat(b["log_date"]),
            bbt_celsius=b.get("bbt_celsius"),
            cervical_mucus=b.get("cervical_mucus"),
            lh_test=b.get("lh_test"),
        )
        for b in body.biomarkers
        if "log_date" in b
    ]
    return predict_cycle(
        period_starts=body.period_starts,
        age_band=body.age_band,
        typical_cycle_length=body.typical_cycle_length,
        biomarkers=signals,
    )


@router.get("/{subject_id}", response_model=CyclePredictionResult)
async def predict_for_subject(
    subject_id: str,
    age_band: str | None = None,
    typical_cycle_length: int | None = None,
    db: AsyncSession = Depends(get_db),
) -> CyclePredictionResult:
    periods = (
        await db.scalars(
            select(CyclePeriod.start_date)
            .where(CyclePeriod.subject_id == subject_id)
            .order_by(CyclePeriod.start_date.asc())
        )
    ).all()
    logs = (
        await db.scalars(
            select(DailyLog)
            .where(DailyLog.subject_id == subject_id)
            .order_by(DailyLog.log_date.asc())
        )
    ).all()
    signals = [
        BiomarkerSignal(
            log_date=l.log_date,
            bbt_celsius=l.bbt_celsius,
            cervical_mucus=l.cervical_mucus,
            lh_test=l.lh_test,
        )
        for l in logs
        if l.bbt_celsius is not None or l.cervical_mucus or l.lh_test
    ]
    return predict_cycle(
        period_starts=list(periods),
        age_band=age_band,
        typical_cycle_length=typical_cycle_length,
        biomarkers=signals,
    )
