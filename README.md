<div align="center">

# 💊 DoseMate — Your Medication Mate

**An AI-powered medication companion: ask about your medicines, build a drug‑interaction‑aware schedule, get reminders, and stay consistent — in one friendly, bilingual app.**

[![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![LangGraph](https://img.shields.io/badge/LangGraph-Multi--Agent-FF6B35)](https://langchain-ai.github.io/langgraph)
[![ChromaDB](https://img.shields.io/badge/ChromaDB-Vector%20DB-E85D4A)](https://trychroma.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**🔗 Live demo:** https://MoBkr-dosemate.hf.space

</div>

---

## Overview

Roughly half of patients don't take their long‑term medications as prescribed — they forget
doses, misunderstand instructions, or unknowingly combine drugs that interact dangerously.
**DoseMate** turns that confusion into clarity:

- 💬 **Ask anything** about a medicine (by text or by photo) and get grounded, plain‑language answers.
- 📅 **Build a safe daily schedule** that respects meal timing and automatically spaces out
  dangerous **drug–drug interactions (DDI)**.
- 🔔 **Get reminders** (background Web Push + in‑app alarm) and confirm Taken / Snooze / Skip.
- ⭐ **Stay motivated** with points, streaks, badges, and an app‑wide leaderboard.

It's a full‑stack, multi‑user, **responsive** web app with **English/Arabic (RTL)** support,
deployed behind a single public HTTPS link.

---

## Key Features

| | Feature |
|---|---|
| 🤖 | **Multimodal medical chatbot** — text *or* a photo of a medicine box; answers grounded in a verified knowledge base (RAG) |
| 📅 | **DDI‑aware schedule builder** — clinical logic for meal timing, doses/day, and interaction‑gap spacing |
| ✅ | **Today's doses** — Taken / Snooze / Skip, with an in‑app alarm and points animation |
| 🔔 | **Real Web Push reminders** — Service Worker + VAPID; arrive even when the tab is closed |
| 🏅 | **Gamification** — points, streaks, 9 progress‑tracked badges, leaderboard (week/month/all) |
| 📚 | **Medicines library** — browse every drug with full details (uses, dosing, side effects, interactions, warnings) |
| 📊 | **Weekly adherence chart** on the dashboard |
| 🌍 | **Bilingual (EN/AR + RTL)**, fully responsive, with an in‑app guide |
| 👤 | **Accounts** — JWT auth; per‑user conversations, schedule, doses, and progress |

---

## 🧠 Model & System Architecture

DoseMate's intelligence is a **4‑agent LangGraph pipeline** with conditional routing, backed by
**Retrieval‑Augmented Generation (RAG)** and a **deterministic scheduling engine**.

```
                        ┌─────────────────────────────────────────────┐
   User input  ───────▶ │   text question        │     medicine photo  │
                        └──────────┬─────────────────────────┬─────────┘
                                   │ (text)                  │ (image)
                        ┌──────────▼──────────┐   ┌───────────▼───────────┐
                        │   Rewrite Agent      │   │     Vision Agent      │
                        │   Groq · Llama 3.1   │   │  Google Gemini 2.5    │
                        │   resolve refs /     │   │  identify medicine    │
                        │   translate query    │   │  name from photo      │
                        └──────────┬───────────┘   └───────────┬───────────┘
                                   └────────────┬──────────────┘
                                   ┌────────────▼─────────────┐
                                   │     Retriever Agent       │
                                   │  ChromaDB + MiniLM (RAG)  │  ◀─ medicines knowledge base
                                   │  top‑k semantic search    │     (embedded, 164 chunks)
                                   └────────────┬─────────────┘
                                   ┌────────────▼─────────────┐
                                   │     Response Agent        │
                                   │  Groq · Llama 3.1         │  ─▶ grounded, plain‑language
                                   │  grounded + same language │     answer (EN/AR)
                                   └───────────────────────────┘

  Scheduling engine:  selected meds
       └─▶ (A) LLM extracts doses/day + meal timing per drug
       └─▶ (B) deterministic solver assigns clock times + enforces DDI gaps
       └─▶ visual daily timeline  +  interaction warnings
```

### How the pipeline reasons
1. **Routing** — a conditional entry edge sends images to the **Vision Agent** and text to the **Rewrite Agent**.
2. **Vision Agent (Gemini 2.5 Flash Lite)** — identifies the medicine name from a photo of the packaging.
3. **Rewrite Agent (Llama 3.1 via Groq)** — rewrites/translates the query and resolves references
   ("it", "its side effects") using conversation history.
4. **Retriever Agent (ChromaDB + `all-MiniLM-L6-v2`)** — runs semantic vector search over the medicine
   knowledge base and returns the top‑k most relevant chunks.
5. **Response Agent (Llama 3.1 via Groq)** — generates a concise, friendly answer **grounded only in the
   retrieved content**, in the user's language, and refuses to diagnose or change prescriptions.

### DDI‑aware scheduling (hybrid AI + rules)
- **Pass A (LLM extraction):** per drug, extract doses/day, meal timing, and spacing hint
  (with a regex fallback).
- **Pass B (deterministic engine):** place clock times against meal anchors, then run a
  constraint‑relaxation pass that **separates interacting drugs by their recommended gap**.
  High‑severity interactions with no known safe gap are **flagged, never guessed**.

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| **Languages** | Python, JavaScript (JSX), HTML, CSS, SQL |
| **Backend** | FastAPI, Uvicorn, SQLAlchemy, Pydantic, APScheduler |
| **AI orchestration** | LangGraph, LangChain |
| **LLM** | Groq — Llama 3.1 8B Instant |
| **Vision** | Google Gemini 2.5 Flash Lite |
| **Embeddings** | HuggingFace `all-MiniLM-L6-v2` (local) |
| **Vector DB** | ChromaDB |
| **Database** | PostgreSQL / SQLite (via `DATABASE_URL`) |
| **Auth** | JWT (python-jose), bcrypt |
| **Reminders** | Web Push (pywebpush + VAPID), Service Workers |
| **Frontend** | React 19, Vite, React Router, Axios, Lucide |
| **Deployment** | Docker, Hugging Face Spaces |

---

## 📁 Project Structure

```
.
├── main.py                 # FastAPI app: chat pipeline + REST routers + static frontend
├── workflow.py             # LangGraph 4-agent graph
├── agents.py               # Vision / Rewrite / Retriever / Response agents
├── prompt.py               # System prompts
├── state.py                # Shared graph state
├── database.py             # SQLAlchemy models + engine (DATABASE_URL)
├── medication_data.py      # medicines.json loader + DDI detection
├── schedule_service.py     # DDI-aware scheduling algorithm
├── dose_service.py         # daily dose materialization
├── scheduler.py            # APScheduler reminder/missed-dose jobs
├── push_service.py         # Web Push (VAPID)
├── gamification_service.py # points, streaks, badges
├── auth.py                 # JWT + password hashing
├── routers/                # auth, medications, schedule, notifications, gamification, settings, v2
├── medicines.json          # structured medicine knowledge base (18 drugs)
├── build_chroma.py         # one-time vector store builder
├── requirements.txt
├── Dockerfile              # single-image build (frontend + backend)
└── frontend/               # React + Vite SPA
    └── src/
        ├── pages/          # Dashboard, ScheduleBuilder, Today, MedsLibrary, Leaderboard, Profile, Login, Signup
        ├── components/     # Sidebar, DoseReminder, Celebration, HelpGuide, Layout, ...
        ├── auth/ · i18n/   # AuthContext, I18nContext (EN/AR)
        └── api.js · theme.jsx · push.js
```

---

## 🚀 Getting Started

### Prerequisites
- Python 3.11+, Node.js 18+
- A [Groq API key](https://console.groq.com) (free) and a [Google Gemini API key](https://aistudio.google.com) (free)
- PostgreSQL (or use SQLite locally)

### 1. Backend
```bash
pip install -r requirements.txt

# create .env (see Environment Variables below)
python build_chroma.py          # build the vector store (one-time)
uvicorn main:app --reload        # http://localhost:8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev                      # http://localhost:5173
```

### Environment Variables (`.env`)
```env
GROQ_API_KEY=your_groq_key
GOOGLE_API_KEY=your_gemini_key
DATABASE_URL=postgresql://user:password@host:5432/dosemate   # or sqlite:///./dosemate.db
JWT_SECRET=a_long_random_string
# Optional (Web Push):
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_CLAIM_EMAIL=mailto:admin@example.com
```

---

## 🔌 API (selected)

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/auth/signup` · `/auth/login` | Account + JWT |
| `POST` | `/chat` | Multimodal chat (text/image) |
| `GET` | `/medications/catalog` · `/medications/info/{name}` | Drug catalog & details |
| `POST` | `/schedule/generate` | Generate DDI-aware schedule |
| `GET` | `/schedule/today` · `/schedule/export.ics` | Today's doses · calendar export |
| `POST` | `/notifications/dose/{id}/respond` | Taken / Snooze / Skip |
| `GET` | `/gamification/me` · `/leaderboard` · `/history` | Points, badges, leaderboard |

Interactive API docs available at `/docs` when the backend is running.

---

## 🛡 Responsible AI

- **Grounded answers:** the assistant responds **only** from a verified knowledge base and says so
  when information is missing — reducing hallucination.
- **Stays in scope:** it **never diagnoses** and **never** tells a user to start/stop/change a prescription.
- **Safe‑by‑default scheduling:** high‑severity interactions with no known safe gap are **flagged for a
  pharmacist**, not guessed.
- **Human‑in‑the‑loop:** final clinical judgment stays with a licensed professional.
- **Disclaimer:** *DoseMate is a helpful assistant, not a substitute for your pharmacist or doctor.*

---

## 📄 License

Released under the **MIT License** — see [LICENSE](LICENSE).

<div align="center">

*DoseMate — take your meds, live your life. 💚*

</div>
