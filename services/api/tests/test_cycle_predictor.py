from datetime import date, timedelta
from app.ml.cycle_predictor import BiomarkerSignal, predict_cycle


def test_regular_cycle_bayesian_prediction() -> None:
    starts = [
        date(2026, 8, 1),
        date(2026, 8, 29),
        date(2026, 9, 26),
        date(2026, 10, 24),
    ]
    res = predict_cycle(starts, today=date(2026, 11, 1), age_band="20_29")
    assert 27.5 <= res.predicted_cycle_length <= 29.0
    assert res.missed_log_detected is False
    assert res.predicted_period_start == date(2026, 11, 21)
    assert res.fertile_window_start < res.ovulation_date <= res.fertile_window_end


def test_missed_log_artifact_splitting() -> None:
    # 56-day gap represents a missed log between two 28-day cycles
    starts = [
        date(2026, 7, 1),
        date(2026, 8, 26),
        date(2026, 9, 23),
    ]
    res = predict_cycle(starts, today=date(2026, 10, 1))
    assert res.missed_log_detected is True
    assert 27.0 <= res.predicted_cycle_length <= 30.0


def test_biomarker_lh_peak_refines_ovulation() -> None:
    cycle_start = date(2026, 10, 1)
    lh_peak_day = date(2026, 10, 14)
    signals = [BiomarkerSignal(log_date=lh_peak_day, lh_test="peak")]
    res = predict_cycle(
        [date(2026, 9, 3), cycle_start],
        today=date(2026, 10, 15),
        biomarkers=signals,
    )
    assert res.biomarker_ovulation_adjusted is True
    assert res.ovulation_date == lh_peak_day + timedelta(days=1)


def test_bbt_thermal_shift_refines_ovulation() -> None:
    cycle_start = date(2026, 10, 1)
    signals = [
        BiomarkerSignal(log_date=date(2026, 10, 11), bbt_celsius=36.3),
        BiomarkerSignal(log_date=date(2026, 10, 12), bbt_celsius=36.35),
        BiomarkerSignal(log_date=date(2026, 10, 13), bbt_celsius=36.32),
        BiomarkerSignal(log_date=date(2026, 10, 14), bbt_celsius=36.70),
    ]
    res = predict_cycle([cycle_start], today=date(2026, 10, 15), biomarkers=signals)
    assert res.biomarker_ovulation_adjusted is True
    assert res.ovulation_date == date(2026, 10, 13)
