from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal
import numpy as np
from pydantic import BaseModel

# Population-level priors (days) informed by large-scale mHealth cycle studies
POPULATION_PRIORS_BY_AGE: dict[str, tuple[float, float]] = {
    "under_20": (30.5, 4.2),
    "20_29": (29.4, 3.1),
    "30_39": (28.6, 2.8),
    "40_49": (27.9, 3.8),
    "50_plus": (31.0, 5.5),
}
DEFAULT_PRIOR = (29.3, 3.2)
DEFAULT_LUTEAL_MEAN = 13.5


@dataclass
class BiomarkerSignal:
    log_date: date
    bbt_celsius: float | None = None
    cervical_mucus: str | None = None  # dry | sticky | creamy | egg_white | watery
    lh_test: str | None = None         # negative | high | peak


class CyclePredictionResult(BaseModel):
    predicted_period_start: date
    predicted_cycle_length: float
    cycle_length_std: float
    confidence_window_days: int
    ovulation_date: date
    fertile_window_start: date
    fertile_window_end: date
    pms_window_start: date
    current_cycle_day: int
    current_phase: Literal["menstrual", "follicular", "ovulation", "luteal"]
    missed_log_detected: bool
    biomarker_ovulation_adjusted: bool


def _detect_and_split_missed_cycles(
    raw_lengths: list[int], prior_mean: float
) -> tuple[list[float], bool]:
    """
    Accounts for self-tracking artifacts (arXiv:2102.12439):
    If an observed interval between logged periods is >= 1.75x the baseline
    (and <= 4.5x), treat it as k missed logs rather than a single 58-day cycle.
    """
    adjusted: list[float] = []
    missed_detected = False
    for length in raw_lengths:
        if length < 15:
            # Ignore spurious duplicate/mid-cycle spotting entries
            continue
        ratio = length / max(prior_mean, 21.0)
        if ratio >= 1.75 and ratio <= 4.5:
            k = max(2, round(ratio))
            split_len = length / k
            if 20.0 <= split_len <= 42.0:
                adjusted.extend([split_len] * k)
                missed_detected = True
                continue
        adjusted.append(float(length))
    return adjusted, missed_detected


def _bayesian_posterior(
    observations: list[float], prior_mean: float, prior_std: float
) -> tuple[float, float]:
    """
    Normal-Normal conjugate update for per-user cycle length posterior.
    Blends population prior with individual cycle history.
    """
    if not observations:
        return prior_mean, prior_std

    obs = np.array(observations, dtype=float)
    n = len(obs)
    obs_var = max(float(np.var(obs, ddof=1)) if n > 1 else prior_std**2, 2.25)
    prior_var = prior_std**2

    post_var = 1.0 / (1.0 / prior_var + n / obs_var)
    post_mean = post_var * (prior_mean / prior_var + float(np.sum(obs)) / obs_var)
    post_std = float(np.sqrt(post_var + obs_var * 0.5))
    return round(float(post_mean), 1), round(min(max(post_std, 1.2), 6.5), 1)


def _refine_ovulation_with_biomarkers(
    base_ovulation: date,
    cycle_start: date,
    biomarkers: list[BiomarkerSignal],
) -> tuple[date, bool]:
    """
    Refines ovulation estimate using LH peak, egg-white cervical mucus, or BBT thermal shift.
    """
    relevant = [b for b in biomarkers if b.log_date >= cycle_start]
    if not relevant:
        return base_ovulation, False

    relevant.sort(key=lambda b: b.log_date)

    # 1. LH Peak typically precedes ovulation by ~24-36 hours
    lh_peaks = [b.log_date for b in relevant if b.lh_test == "peak"]
    if lh_peaks:
        return lh_peaks[-1] + timedelta(days=1), True

    # 2. BBT thermal shift: >= 0.25C jump over previous 3-day baseline
    bbt_points = [(b.log_date, b.bbt_celsius) for b in relevant if b.bbt_celsius is not None]
    if len(bbt_points) >= 4:
        for idx in range(3, len(bbt_points)):
            baseline = float(np.mean([bbt_points[j][1] for j in range(idx - 3, idx)]))
            if bbt_points[idx][1] - baseline >= 0.25:
                # Ovulation likely occurred 1 day before the thermal rise
                return bbt_points[idx][0] - timedelta(days=1), True

    # 3. Egg-white / watery cervical mucus peak
    ew_days = [b.log_date for b in relevant if b.cervical_mucus in ("egg_white", "watery")]
    if ew_days:
        return ew_days[-1], True

    return base_ovulation, False


def predict_cycle(
    period_starts: list[date],
    today: date | None = None,
    age_band: str | None = None,
    typical_cycle_length: int | None = None,
    biomarkers: list[BiomarkerSignal] | None = None,
) -> CyclePredictionResult:
    today = today or date.today()
    prior_mean, prior_std = POPULATION_PRIORS_BY_AGE.get(age_band or "", DEFAULT_PRIOR)
    if typical_cycle_length and 21 <= typical_cycle_length <= 45:
        prior_mean = float(typical_cycle_length)

    sorted_starts = sorted(set(period_starts))
    if not sorted_starts:
        # Fallback if user hasn't logged any period yet
        last_start = today - timedelta(days=7)
        raw_lengths: list[int] = []
    else:
        last_start = sorted_starts[-1]
        raw_lengths = [
            (sorted_starts[i] - sorted_starts[i - 1]).days
            for i in range(1, len(sorted_starts))
        ]

    cleaned_lengths, missed_detected = _detect_and_split_missed_cycles(raw_lengths, prior_mean)
    post_mean, post_std = _bayesian_posterior(cleaned_lengths, prior_mean, prior_std)

    predicted_len_int = max(21, min(45, round(post_mean)))
    predicted_period_start = last_start + timedelta(days=predicted_len_int)
    # If predicted date is already in the past, project forward by cycle length
    while predicted_period_start <= today:
        predicted_period_start += timedelta(days=predicted_len_int)

    base_ovulation = predicted_period_start - timedelta(days=round(DEFAULT_LUTEAL_MEAN))
    ovulation_date, bio_adjusted = _refine_ovulation_with_biomarkers(
        base_ovulation, last_start, biomarkers or []
    )

    fertile_start = ovulation_date - timedelta(days=4)
    fertile_end = ovulation_date + timedelta(days=1)
    pms_start = predicted_period_start - timedelta(days=5)
    confidence_window = max(1, min(5, round(post_std)))

    current_cycle_day = max(1, (today - last_start).days + 1)
    if current_cycle_day <= 5:
        phase: Literal["menstrual", "follicular", "ovulation", "luteal"] = "menstrual"
    elif fertile_start <= today <= fertile_end:
        phase = "ovulation"
    elif today < fertile_start:
        phase = "follicular"
    else:
        phase = "luteal"

    return CyclePredictionResult(
        predicted_period_start=predicted_period_start,
        predicted_cycle_length=post_mean,
        cycle_length_std=post_std,
        confidence_window_days=confidence_window,
        ovulation_date=ovulation_date,
        fertile_window_start=fertile_start,
        fertile_window_end=fertile_end,
        pms_window_start=pms_start,
        current_cycle_day=current_cycle_day,
        current_phase=phase,
        missed_log_detected=missed_detected,
        biomarker_ovulation_adjusted=bio_adjusted,
    )
