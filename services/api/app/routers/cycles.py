from datetime import date
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import get_db
from app.db.models import CyclePeriod, DailyLog

router = APIRouter(prefix="/v1/cycles", tags=["cycles"])


class PeriodLogRequest(BaseModel):
    subject_id: str
    start_date: date
    end_date: date | None = None
    flow_intensity: str = "medium"


class DailyLogRequest(BaseModel):
    subject_id: str
    log_date: date
    symptoms: list[str] = []
    moods: list[str] = []
    lifestyle: list[str] = []
    flow: str | None = None
    bbt_celsius: float | None = None
    cervical_mucus: str | None = None
    lh_test: str | None = None
    water_ml: int | None = None
    sleep_hours: float | None = None
    notes: str | None = None


@router.post("/periods")
async def log_period(body: PeriodLogRequest, db: AsyncSession = Depends(get_db)) -> dict:
    period = CyclePeriod(
        subject_id=body.subject_id,
        start_date=body.start_date,
        end_date=body.end_date,
        flow_intensity=body.flow_intensity,
    )
    db.add(period)
    await db.commit()
    await db.refresh(period)
    return {"id": period.id, "start_date": period.start_date.isoformat()}


@router.get("/periods/{subject_id}")
async def list_periods(subject_id: str, db: AsyncSession = Depends(get_db)) -> list[dict]:
    rows = (
        await db.scalars(
            select(CyclePeriod)
            .where(CyclePeriod.subject_id == subject_id)
            .order_by(CyclePeriod.start_date.asc())
        )
    ).all()
    return [
        {
            "id": r.id,
            "start_date": r.start_date.isoformat(),
            "end_date": r.end_date.isoformat() if r.end_date else None,
            "flow_intensity": r.flow_intensity,
        }
        for r in rows
    ]


@router.post("/logs")
async def upsert_daily_log(body: DailyLogRequest, db: AsyncSession = Depends(get_db)) -> dict:
    existing = await db.scalar(
        select(DailyLog).where(
            DailyLog.subject_id == body.subject_id,
            DailyLog.log_date == body.log_date,
        )
    )
    if existing:
        existing.symptoms = body.symptoms
        existing.moods = body.moods
        existing.lifestyle = body.lifestyle
        existing.flow = body.flow
        existing.bbt_celsius = body.bbt_celsius
        existing.cervical_mucus = body.cervical_mucus
        existing.lh_test = body.lh_test
        existing.water_ml = body.water_ml
        existing.sleep_hours = body.sleep_hours
        existing.notes = body.notes
        await db.commit()
        return {"id": existing.id, "log_date": existing.log_date.isoformat(), "updated": True}

    log = DailyLog(**body.model_dump())
    db.add(log)
    await db.commit()
    await db.refresh(log)
    return {"id": log.id, "log_date": log.log_date.isoformat(), "updated": False}
