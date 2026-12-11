from __future__ import annotations

import base64
import json
import os
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey, X25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import httpx
from pydantic import BaseModel

CORE_API_URL = os.getenv("CORE_API_URL", "http://localhost:8000").rstrip("/")

# Ephemeral-per-boot X25519 keypair for OHTTP-style envelope unwrapping
_RELAY_PRIVATE_KEY = X25519PrivateKey.generate()
_RELAY_PUBLIC_BYTES = _RELAY_PRIVATE_KEY.public_key().public_bytes(
    encoding=serialization.Encoding.Raw,
    format=serialization.PublicFormat.Raw,
)

app = FastAPI(title="Flo OHTTP-Style Privacy Relay", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class SealedEnvelopeRequest(BaseModel):
    ephemeral_pubkey_b64: str | None = None
    nonce_b64: str | None = None
    ciphertext_b64: str | None = None
    # Optional cleartext-inner fallback for local dev/testing when WebCrypto X25519 is unavailable
    method: str | None = None
    path: str | None = None
    body: dict | None = None


def _decrypt_envelope(req: SealedEnvelopeRequest) -> dict:
    if req.ephemeral_pubkey_b64 and req.nonce_b64 and req.ciphertext_b64:
        client_pub = X25519PublicKey.from_public_bytes(base64.b64decode(req.ephemeral_pubkey_b64))
        shared_secret = _RELAY_PRIVATE_KEY.exchange(client_pub)
        aes_key = HKDF(
            algorithm=hashes.SHA256(),
            length=32,
            salt=None,
            info=b"flo-ohttp-v1",
        ).derive(shared_secret)
        plaintext = AESGCM(aes_key).decrypt(
            base64.b64decode(req.nonce_b64),
            base64.b64decode(req.ciphertext_b64),
            None,
        )
        return json.loads(plaintext.decode("utf-8"))

    if req.method and req.path:
        return {"method": req.method, "path": req.path, "body": req.body}

    raise HTTPException(status_code=400, detail="Invalid OHTTP envelope")


def build_sanitized_headers() -> dict[str, str]:
    """
    Strips all client IP, User-Agent, Cookie, Origin, and Authorization headers
    so the core API never receives network-identifying metadata.
    """
    return {
        "Content-Type": "application/json",
        "X-OHTTP-Relayed": "true",
    }


@app.get("/health")
async def health() -> dict:
    return {"status": "ok", "relay": "ohttp-v1"}


@app.get("/ohttp/config")
async def get_ohttp_config() -> dict:
    return {
        "kem": "X25519",
        "aead": "AES-256-GCM",
        "kdf": "HKDF-SHA256",
        "public_key_b64": base64.b64encode(_RELAY_PUBLIC_BYTES).decode("ascii"),
    }


async def _forward_to_core(method: str, target_url: str, body: dict | None, headers: dict[str, str]) -> dict:
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.request(method=method, url=target_url, json=body, headers=headers)
        return {
            "status_code": resp.status_code,
            "data": resp.json() if resp.content else None,
        }


@app.post("/ohttp/gateway")
async def ohttp_gateway(req: SealedEnvelopeRequest) -> dict:
    inner = _decrypt_envelope(req)
    method = str(inner.get("method", "GET")).upper()
    path = str(inner.get("path", ""))
    if not path.startswith("/v1/"):
        raise HTTPException(status_code=403, detail="Only /v1/ API paths are allowed through the relay")

    body = inner.get("body")
    target_url = f"{CORE_API_URL}{path}"
    headers = build_sanitized_headers()
    return await _forward_to_core(method, target_url, body, headers)
