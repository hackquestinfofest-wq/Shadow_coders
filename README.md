# CyberResolve AI

> **Tagline:** *Connecting Crimes. Accelerating Justice.*  
> **Cyber Awareness Toolkit (`CyberResolve Shield`):** *Check Before You Click. Verify Before You Pay.*

CyberResolve AI is a full-stack cybercrime reporting, prevention, and investigation prototype combining:
- **Citizen Portal:** Multilingual voice/text cybercrime intake (English, Hindi, Marathi, Konkani) powered by Groq, character-level UTR/transaction ID verification, and local SHA-256 evidence hashing.
- **CyberResolve Shield (`/user/awareness`):** Camera & screenshot UPI QR safety scanner (`html5-qrcode` + browser `BarcodeDetector`), rule-based suspicious message analyzer, website/link reputation scanner (Google Safe Browsing API v5 / Web Risk), Community Scam Registry, Guardian Mode family assistance workflows, 10 scam awareness cards, 10-question scam simulator, daily safety tips, and one-tap `1930` / `cybercrime.gov.in` emergency help.
- **Cybersecurity Team Command Center:** Role-protected complaint triage, Fraud DNA shared-identifier correlation graph, public alert publishing, and RFC 6238 TOTP MFA.

> **Prototype Notice:** CyberResolve AI is a hackathon demonstration application, not an official government or police FIR portal. For real cybercrime in India, call **1930** or visit [https://cybercrime.gov.in/](https://cybercrime.gov.in/).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, `html5-qrcode`
- **Backend:** Express (`server.ts` / Vercel Serverless entrypoint `api/index.ts`), Node.js built-in SQLite (`node:sqlite`), RFC 6238 TOTP MFA (`node:crypto`)
- **APIs (Backend-only):** Groq Chat Completions & Whisper Audio Transcription, Google Safe Browsing API v5 (`hashes:search` / `urls:search` Protobuf + JSON) or Google Cloud Web Risk, optional Supabase Community Scam Registry REST

---

## Local Setup & Commands

### Prerequisites

- **Node.js 22+** (required for built-in `node:sqlite`) and `npm`

### 1. Install Dependencies

```bash
npm ci
```

### 2. Configure Backend Environment Variables

Copy the template and fill in your credentials locally (never commit `.env.local`):

```bash
cp .env.example .env.local
```

Required / optional variables (kept strictly server-side):

| Variable | Purpose |
|---|---|
| `AI_PROVIDER` | `groq` (default) or Gemini fallback |
| `GROQ_API_KEY` | Groq API key for complaint intake & Whisper audio transcription |
| `GROQ_MODEL` | Default: `openai/gpt-oss-20b` |
| `GROQ_TRANSCRIPTION_MODEL` | Default: `whisper-large-v3-turbo` |
| `AI_MAX_OUTPUT_TOKENS` | Output token cap (default `1200`) |
| `URL_REPUTATION_PROVIDER` | `google_safe_browsing` (non-commercial) or `google_web_risk` |
| `GOOGLE_SAFE_BROWSING_METHOD` | `hashes` (default privacy-preserving prefix lookup) or `urls` |
| `GOOGLE_SAFE_BROWSING_API_KEY` | Google Cloud API key with Safe Browsing API enabled |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Optional hosted Supabase URL & key for `cr_registry_reports` |

### 3. Run Locally

```bash
npm run dev
```

Open `http://localhost:3000` (Cyber Awareness Shield: `http://localhost:3000/user/awareness`).  
*(Note: Browser camera and microphone require `https://` or `http://localhost` secure context.)*

### 4. Local Database & Account Management CLI

```bash
npm run manage
```

Provides terminal tools to inspect users, set/reset test account passwords, provision Team TOTP MFA secrets, inspect complaints/chat/registry/Guardian records, and run migration/API diagnostics.

### 5. Verification Commands

```bash
npm run typecheck
npm run lint
npm run build
npm test
```

---

## Uploading to GitHub

This project includes a configured `.gitignore` so secrets and build caches (`.env`, `.env.local`, `/data/*.db`, `node_modules/`, `dist/`) are never pushed.

### Option A — Using Git CLI

1. Extract the clean project archive (or open the project folder) and initialize Git if needed:

   ```bash
   git init -b main
   git add .
   git commit -m "Initial commit: CyberResolve AI"
   ```

2. Create a new empty repository on GitHub (for example, `CyberResolve-AI`), then push:

   ```bash
   git remote add origin https://github.com/<your-username>/CyberResolve-AI.git
   git push -u origin main
   ```

### Option B — Using GitHub Web Upload

1. Extract `cyberresolve-ai-github-ready.zip` to a local folder.
2. Create a new repository on GitHub and click **uploading an existing file**.
3. Drag and drop the extracted repository files/folders directly (never upload `.env.local` or local `/data/*.db` files).

---

## Deploying to Vercel

1. Import this repository into Vercel (`Framework Preset: Vite`, `Install Command: npm ci`, `Build Command: npm run build`, `Output Directory: dist`).
2. [`vercel.json`](vercel.json) configures SPA fallback routing for client views (such as `/user/awareness`) while routing `/api/*` requests to [`api/index.ts`](api/index.ts) -> [`server.ts`](server.ts), and sets `Permissions-Policy: camera=(self), microphone=(self)`.
3. Add backend environment variables (`GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_TRANSCRIPTION_MODEL`, `AI_PROVIDER`, `URL_REPUTATION_PROVIDER`, `GOOGLE_SAFE_BROWSING_METHOD`, `GOOGLE_SAFE_BROWSING_API_KEY`, and optionally Supabase/Postgres credentials) inside **Vercel Project Settings -> Environment Variables**.
4. **Database Persistence Note:** Local development stores SQLite data in `data/cyberresolve.db` (excluded via `.gitignore`). On Vercel Serverless Functions, local SQLite falls back to `/tmp/cyberresolve.db` (ephemeral across cold starts); connect hosted Supabase/Postgres credentials for durable multi-instance production persistence.
