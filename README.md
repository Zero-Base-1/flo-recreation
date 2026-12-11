# Flo Health Recreation

A cross-platform (iOS, Android, Web) women's health, cycle tracking, and AI insights application modeled on Flo Health's documented architecture:

- **Mobile & Web (`apps/mobile`)**: Expo (React Native + TypeScript) with Flo's warm coral/blush UI, interactive SVG Cycle Ring, multi-month Calendar, 70+ symptom/lifestyle/biomarker logger, Backend-Driven UI (BDUI) onboarding, and local-first encrypted SQLite storage.
- **Core Backend (`services/api`)**: Python FastAPI with a Hierarchical Bayesian / Generative cycle prediction engine (inspired by `arXiv:2102.12439`), deterministic clinical-pattern Symptom Checker, BDUI schema server, and pluggable `LLMProvider` (`gemini`, `ollama`, or `offline`).
- **OHTTP-Style Privacy Relay (`services/relay`)**: RFC 9458-inspired gateway that unwraps encrypted client envelopes and strips IP/identifying headers before forwarding to `services/api` for Anonymous Mode.

## Quick Start

### 1. Backend API (`services/api`)
```powershell
cd services/api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. OHTTP Privacy Relay (`services/relay`)
```powershell
cd services/relay
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```

### 3. Mobile / Web Client (`apps/mobile`)
```powershell
cd apps/mobile
npm install
npx expo start --web
```

## Switching AI Providers
Set in `services/api/.env` (see `.env.example`):
- **Gemini:** `LLM_PROVIDER=gemini` and `GEMINI_API_KEY=...`
- **Local LLM (Ollama / OpenAI-compatible):** `LLM_PROVIDER=ollama`, `LLM_BASE_URL=http://localhost:11434/v1`, `LLM_MODEL=llama3.2`
- **Offline Rule-Based Fallback:** `LLM_PROVIDER=offline`
