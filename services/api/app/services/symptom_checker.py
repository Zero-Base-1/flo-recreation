from __future__ import annotations

from datetime import date
from pydantic import BaseModel


class SymptomPatternFinding(BaseModel):
    pattern_id: str
    title: str
    severity: str  # info | watch | discuss_with_doctor
    summary: str
    matched_signals: list[str]
    doctor_questions: list[str]


class SymptomCheckerReport(BaseModel):
    analyzed_days: int
    total_logs: int
    findings: list[SymptomPatternFinding]
    disclaimer: str = (
        "Informational self-tracking summary only. Not a medical diagnosis. "
        "Consult a qualified healthcare professional for medical advice."
    )


def analyze_symptom_patterns(
    cycle_lengths: list[int],
    daily_logs: list[dict],
) -> SymptomCheckerReport:
    findings: list[SymptomPatternFinding] = []
    symptom_counts: dict[str, int] = {}
    heavy_flow_days = 0

    for log in daily_logs:
        for sym in log.get("symptoms", []):
            symptom_counts[sym] = symptom_counts.get(sym, 0) + 1
        if log.get("flow") == "heavy":
            heavy_flow_days += 1

    # 1. Irregular / Long Cycles + Hyperandrogenic/Metabolic indicators (PCOS pattern)
    long_or_irregular = any(c > 35 or c < 21 for c in cycle_lengths)
    pcos_signals = [s for s in ("acne", "excess_hair", "hair_thinning", "fatigue", "weight_change") if symptom_counts.get(s, 0) >= 2]
    if long_or_irregular and pcos_signals:
        findings.append(
            SymptomPatternFinding(
                pattern_id="irregular_pcos_indicators",
                title="Irregular Cycle & Hormonal Pattern",
                severity="discuss_with_doctor",
                summary=(
                    "Your logged cycles include lengths outside the typical 21–35 day range "
                    "alongside recurring hormonal/skin or energy symptoms."
                ),
                matched_signals=[f"cycle_lengths:{cycle_lengths[-3:]}"] + pcos_signals,
                doctor_questions=[
                    "Could my irregular cycles be related to PCOS or thyroid function?",
                    "Would a hormone panel or pelvic ultrasound be helpful?",
                ],
            )
        )

    # 2. Severe Pain + Heavy Flow (Dysmenorrhea / Endometriosis pattern)
    pain_hits = sum(symptom_counts.get(s, 0) for s in ("severe_cramps", "pelvic_pain", "painful_intercourse", "lower_back_pain"))
    if pain_hits >= 3 and heavy_flow_days >= 2:
        findings.append(
            SymptomPatternFinding(
                pattern_id="dysmenorrhea_endo_indicators",
                title="Recurring Pelvic Pain & Heavy Flow",
                severity="discuss_with_doctor",
                summary=(
                    "Multiple logs show recurring pelvic/cramp pain paired with heavy bleeding days."
                ),
                matched_signals=[f"pain_logs:{pain_hits}", f"heavy_flow_days:{heavy_flow_days}"],
                doctor_questions=[
                    "What could be causing recurring severe cramps and heavy flow?",
                    "Should we evaluate for endometriosis, fibroids, or iron deficiency?",
                ],
            )
        )

    # 3. Recurring PMS / Mood & Sleep pattern
    pms_hits = sum(symptom_counts.get(s, 0) for s in ("bloating", "breast_tenderness", "headache", "insomnia"))
    if pms_hits >= 3:
        findings.append(
            SymptomPatternFinding(
                pattern_id="luteal_pms_pattern",
                title="Recurring Luteal / PMS Symptoms",
                severity="watch",
                summary="You frequently log bloating, tenderness, headaches, or sleep changes.",
                matched_signals=[k for k in ("bloating", "breast_tenderness", "headache", "insomnia") if symptom_counts.get(k, 0) > 0],
                doctor_questions=[
                    "What lifestyle or medical options can ease recurring premenstrual symptoms?"
                ],
            )
        )

    if not findings:
        findings.append(
            SymptomPatternFinding(
                pattern_id="baseline_tracking",
                title="No Notable Red-Flag Patterns Detected",
                severity="info",
                summary=(
                    "Your current logs do not show recurring severe pain or multi-cycle irregularity patterns. "
                    "Continue logging daily for stronger trend insights."
                ),
                matched_signals=[],
                doctor_questions=[],
            )
        )

    return SymptomCheckerReport(
        analyzed_days=90,
        total_logs=len(daily_logs),
        findings=findings,
    )
