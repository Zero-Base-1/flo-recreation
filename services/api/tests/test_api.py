import pytest
from httpx import ASGITransport, AsyncClient
from app.main import app


@pytest.mark.asyncio
async def test_bdui_and_stateless_prediction_and_assistant() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. BDUI onboarding schema
        bdui_resp = await client.get("/v1/bdui/onboarding")
        assert bdui_resp.status_code == 200
        bdui_data = bdui_resp.json()
        assert bdui_data["flow_id"] == "flo_core_onboarding_v1"
        assert len(bdui_data["steps"]) == 5

        # 2. Stateless prediction
        pred_resp = await client.post(
            "/v1/predictions/stateless",
            json={
                "period_starts": ["2026-09-01", "2026-09-29", "2026-10-27"],
                "age_band": "20_29",
            },
        )
        assert pred_resp.status_code == 200
        pred_data = pred_resp.json()
        assert "predicted_period_start" in pred_data
        assert "ovulation_date" in pred_data

        # 3. Symptom checker
        sc_resp = await client.post(
            "/v1/assistant/symptom-checker",
            json={
                "cycle_lengths": [38, 42, 39],
                "daily_logs": [
                    {"symptoms": ["acne", "fatigue"], "flow": "medium"},
                    {"symptoms": ["acne", "fatigue"], "flow": "medium"},
                ],
            },
        )
        assert sc_resp.status_code == 200
        findings = sc_resp.json()["findings"]
        assert any(f["pattern_id"] == "irregular_pcos_indicators" for f in findings)

        # 4. Assistant chat (offline fallback)
        chat_resp = await client.post(
            "/v1/assistant/chat",
            json={
                "message": "When is my fertile window?",
                "cycle_phase": "follicular",
                "cycle_day": 10,
                "provider_override": "offline",
            },
        )
        assert chat_resp.status_code == 200
        assert chat_resp.json()["provider_used"] == "offline"
