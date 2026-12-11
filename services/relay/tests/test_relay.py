import base64
import json
import os
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey, X25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
import pytest
from httpx import ASGITransport, AsyncClient
from app.main import app, build_sanitized_headers


def test_sanitized_headers_strip_pii_and_ip() -> None:
    headers = build_sanitized_headers()
    forbidden = {"x-forwarded-for", "x-real-ip", "user-agent", "cookie", "authorization", "origin"}
    lower_keys = {k.lower() for k in headers}
    assert lower_keys.isdisjoint(forbidden)
    assert headers["X-OHTTP-Relayed"] == "true"


@pytest.mark.asyncio
async def test_ohttp_encrypted_envelope_roundtrip(monkeypatch: pytest.MonkeyPatch) -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://relay") as client:
        cfg = (await client.get("/ohttp/config")).json()
        relay_pub = X25519PublicKey.from_public_bytes(base64.b64decode(cfg["public_key_b64"]))

        # Encrypt inner payload with ephemeral X25519 key
        eph_priv = X25519PrivateKey.generate()
        eph_pub_bytes = eph_priv.public_key().public_bytes_raw()
        shared = eph_priv.exchange(relay_pub)
        aes_key = HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=b"flo-ohttp-v1").derive(shared)
        nonce = os.urandom(12)
        inner = json.dumps({"method": "GET", "path": "/v1/bdui/onboarding"}).encode("utf-8")
        ciphertext = AESGCM(aes_key).encrypt(nonce, inner, None)

        # Mock _forward_to_core so test runs without live core API
        async def fake_forward(method: str, target_url: str, body: dict | None, headers: dict[str, str]) -> dict:
            assert "X-Forwarded-For" not in headers
            assert headers.get("X-OHTTP-Relayed") == "true"
            assert target_url.endswith("/v1/bdui/onboarding")
            return {"status_code": 200, "data": {"flow_id": "flo_core_onboarding_v1"}}

        import app.main as relay_main
        monkeypatch.setattr(relay_main, "_forward_to_core", fake_forward)

        resp = await client.post(
            "/ohttp/gateway",
            json={
                "ephemeral_pubkey_b64": base64.b64encode(eph_pub_bytes).decode("ascii"),
                "nonce_b64": base64.b64encode(nonce).decode("ascii"),
                "ciphertext_b64": base64.b64encode(ciphertext).decode("ascii"),
            },
        )
        assert resp.status_code == 200
        assert resp.json()["data"]["flow_id"] == "flo_core_onboarding_v1"
