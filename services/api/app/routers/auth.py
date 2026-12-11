from datetime import date
import hashlib
import uuid
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import get_db
from app.db.models import AnonymousProfile, StandardUser

router = APIRouter(prefix="/v1/auth", tags=["auth"])


class AnonymousInitRequest(BaseModel):
    age_band: str | None = None
    goal: str = "track_cycle"


class AnonymousInitResponse(BaseModel):
    anon_id: str
    mode: str = "anonymous"


class StandardRegisterRequest(BaseModel):
    email: str
    password: str
    age_band: str | None = None
    goal: str = "track_cycle"


class StandardAuthResponse(BaseModel):
    user_id: str
    mode: str = "standard"


@router.post("/anonymous", response_model=AnonymousInitResponse)
async def create_anonymous_profile(
    body: AnonymousInitRequest,
    db: AsyncSession = Depends(get_db),
) -> AnonymousInitResponse:
    anon_id = f"anon_{uuid.uuid4().hex}"
    profile = AnonymousProfile(anon_id=anon_id, age_band=body.age_band, goal=body.goal)
    db.add(profile)
    await db.commit()
    return AnonymousInitResponse(anon_id=anon_id)


@router.post("/register", response_model=StandardAuthResponse)
async def register_standard_user(
    body: StandardRegisterRequest,
    db: AsyncSession = Depends(get_db),
) -> StandardAuthResponse:
    existing = await db.scalar(select(StandardUser).where(StandardUser.email == body.email))
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    user_id = f"usr_{uuid.uuid4().hex}"
    pw_hash = hashlib.sha256(body.password.encode("utf-8")).hexdigest()
    user = StandardUser(
        user_id=user_id,
        email=body.email,
        password_hash=pw_hash,
        age_band=body.age_band,
        goal=body.goal,
    )
    db.add(user)
    await db.commit()
    return StandardAuthResponse(user_id=user_id)
