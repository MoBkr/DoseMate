# 💊 DoseMate — Your Medication Mate

> An AI-powered companion that helps people **understand, schedule, and stay on track with
> their medications** — combining a multimodal medical chatbot, drug-interaction-aware
> scheduling, smart reminders, and adherence gamification in one friendly app.

**🔗 Live demo:** https://MoBkr-dosemate.hf.space
**Type:** Full-stack AI web application (deployed, multi-user, responsive)
**Languages:** English & Arabic (full RTL support)

---

## 1. The Problem

Medication non-adherence is one of the most expensive, under-addressed problems in healthcare.
Roughly **50% of patients** don't take their long-term medications as prescribed — they forget
doses, get confused about timing, don't understand instructions, mix drugs that interact
dangerously, or simply lose motivation. The consequences are missed treatment, avoidable
hospitalizations, and wasted cost.

The people who struggle most are often **under stress**: an elderly patient on five medications,
a busy caregiver managing a parent's regimen, or someone newly diagnosed and overwhelmed by
instructions they don't fully understand.

**DoseMate turns that confusion into clarity** — it answers medicine questions in plain language,
builds a safe daily schedule that respects drug interactions, reminds users at the right time,
and keeps them motivated to stay consistent.

---

## 2. Who It's For

- **Patients** managing one or more daily medications who want clarity and reminders.
- **Caregivers** helping a family member stay on a safe, consistent regimen.
- **Newly diagnosed users** who need instructions translated into simple, trustworthy answers.
- Anyone who has ever asked *"Can I take these two together?"* or *"When exactly do I take this?"*

---

## 3. What It Does — Feature by Feature

### 🤖 Multimodal AI Medicine Assistant (Chat)
- Ask anything about a medicine — **uses, side effects, dosing, interactions, missed doses**.
- **Upload a photo** of a medicine box/strip → vision AI identifies it, then answers about it.
- Answers are **grounded in a structured knowledge base** (Retrieval-Augmented Generation), so
  they stay factual instead of hallucinated.
- **Friendly pharmacist persona** — warm, conversational, and replies in the user's language
  (English or Arabic).
- Handles greetings/small talk naturally, and **refuses to diagnose or change prescriptions**.

### 📅 DDI-Aware Smart Schedule Builder
- The user picks their medicines; DoseMate **generates a clear daily timeline**.
- The schedule is built with real clinical logic:
  - **Meal timing** (e.g. "with breakfast", "with the evening meal").
  - **Number of doses/day** — derived per drug (LLM extraction + rule-based fallback).
  - **Drug–Drug Interaction (DDI) spacing** — interacting drugs are automatically **separated by
    the recommended gap** (e.g. Aspirin ↔ Ibuprofen spaced ~8 hours).
  - **High-severity interactions** (e.g. Warfarin ↔ Aspirin) raise a **clear red warning** instead
    of silently guessing a gap.
- Output is a **visual vertical timeline** of cards — simple and easy to read.

### ✅ Today's Doses + In-App Alarm
- A daily checklist of each dose with **Taken / Snooze (15 min) / Skip** actions.
- **Skip** shows the drug's real *missed-dose guidance* (never "double up").
- An **in-app alarm** (modal + sound) pops automatically when a dose time arrives.
- **Points animation** floats up when a dose is marked taken.
- Overdue doses are highlighted with a helpful suggestion.

### 🔔 Real Web Push Reminders
- Background **Web Push notifications** (Service Worker + VAPID) — reminders arrive even when the
  tab is closed.
- A per-minute scheduler fires reminders at each dose time and flags missed doses.
- Works over HTTPS on the live deployment, on any device.

### ⭐ Gamification — Points, Streaks, Badges, Leaderboard
- **+10 points** for an on-time dose, **+5** if late — motivating consistency.
- **Streaks** for consecutive adherent days.
- **9 badges** with **live progress bars** (e.g. First Step, Week Warrior 🔥, Centurion 🏆,
  Century Club 💯) — each shows "X more to go".
- A **big celebration animation** (confetti) when a badge is unlocked.
- An **app-wide leaderboard** (All-time / This week / This month) so committed users can compete.

### 📚 Medicines Library
- Browse **every medicine** in the knowledge base; tap any card to see full details:
  uses, how to take it, common & serious side effects, interactions, warnings, storage,
  and missed-dose advice — plus a shortcut to ask the chatbot about it.

### 📊 Weekly Adherence Chart
- A 7-day bar chart on the dashboard shows taken-vs-scheduled doses, helping users see their
  consistency at a glance.

### 🌍 Bilingual + Accessible
- Full **English / Arabic** UI with **RTL** layout switching.
- **Fully responsive** — works on phone, tablet, and desktop (mobile drawer navigation).
- An **interactive in-app guide** explains every feature, the medicines covered, and example
  questions.
- **Calendar export (.ics)** to take the schedule into Google/Apple Calendar.

### 👤 Accounts
- Sign up / log in (JWT auth, bcrypt-hashed passwords). Each user has their own conversations,
  schedule, doses, points, and badges — enabling the leaderboard and personalized experience.

---

## 4. How It Works (Data → AI → Output)

```
                ┌──────────────────────────────────────────────┐
   User input   │  text question   |   medicine photo          │
                └───────┬──────────────────────┬───────────────┘
                        │ (text)               │ (image)
                ┌───────▼────────┐     ┌────────▼─────────┐
                │ Rewrite Agent  │     │  Vision Agent     │
                │ (Groq Llama)   │     │ (Gemini) → name   │
                └───────┬────────┘     └────────┬─────────┘
                        └──────────┬────────────┘
                          ┌────────▼─────────┐
                          │ Retriever Agent  │  ← ChromaDB vector search
                          │ (RAG, top-k)     │     over medicines knowledge base
                          └────────┬─────────┘
                          ┌────────▼─────────┐
                          │ Response Agent   │  → grounded, plain-language answer
                          │ (Groq Llama)     │     in the user's language
                          └──────────────────┘

   Schedule:  selected meds → LLM extracts doses/meal-timing per drug
              → deterministic engine places clock times + enforces DDI gaps
              → visual timeline + interaction warnings
```

---

## 5. AI / Technical Architecture

### AI pipeline
- **LangGraph** 4-agent stateful graph: **Vision → Rewrite → Retrieve → Respond**, with
  conditional routing (image vs text).
- **Retrieval-Augmented Generation (RAG)** over a curated medicine knowledge base, embedded with
  **HuggingFace `all-MiniLM-L6-v2`** and stored in **ChromaDB** — keeps answers grounded.
- **DDI scheduling algorithm**: a hybrid of **LLM extraction** (doses/day + meal timing per drug)
  and a **deterministic constraint solver** that assigns clock times and enforces
  interaction-gap requirements — auditable, not a black box.

### Models & services
| Role | Model / Service |
|------|-----------------|
| Main LLM (chat, rewrite, scheduling) | **Groq — Llama 3.1 8B Instant** |
| Vision (identify medicine from photo) | **Google Gemini 2.5 Flash Lite** |
| Embeddings (semantic search) | **HuggingFace all-MiniLM-L6-v2** (local) |
| Vector database | **ChromaDB** |
| Orchestration | **LangGraph** |

### Stack
- **Backend:** Python, **FastAPI**, SQLAlchemy, APScheduler (reminders), pywebpush + VAPID (push),
  python-jose + bcrypt (auth).
- **Database:** SQLite (deploy) / PostgreSQL-ready.
- **Frontend:** **React 19 + Vite**, React Router, Axios, Lucide icons, custom design system.
- **Knowledge base:** `medicines.json` — 18 medications with rich structured fields (uses, dosing,
  meal relations, side effects, **major drug interactions with severity & recommended gaps**,
  missed-dose instructions, storage, warnings).
- **Deployment:** single **Docker** image (FastAPI serves the built React app) on
  **Hugging Face Spaces**, one public HTTPS link.

---

## 6. Responsible AI

- **Grounded answers (anti-hallucination):** the chatbot answers **only** from the retrieved
  knowledge base, and says so when it doesn't have the information.
- **Stays in its lane:** it **never diagnoses** and **never tells a user to start/stop/change a
  prescription** — it provides information and defers medical decisions to professionals.
- **Clear disclaimer:** "DoseMate is a helpful assistant, **not a substitute** for your pharmacist
  or doctor," shown on the dashboard.
- **Safe-by-default scheduling:** when a high-severity interaction has no known safe gap, the system
  **does not guess** — it surfaces a prominent warning to consult a pharmacist.
- **Human-in-the-loop:** medical judgment (diagnosis, therapy changes, resolving high-risk
  interactions) is intentionally left to a qualified human; the AI informs, it does not decide.

---

## 7. Medicines Covered (Knowledge Base)
Metformin · Lisinopril · Atorvastatin · Amlodipine · Omeprazole · Ibuprofen · Acetaminophen ·
Aspirin · Naproxen · Diphenhydramine · Apixaban · Clopidogrel · Furosemide · Hydrochlorothiazide ·
Losartan · Metoprolol · Simvastatin · Warfarin
*(each with structured uses, dosing, meal timing, side effects, interactions, and warnings)*

---

## 8. Tools & Technologies
- **AI models/APIs:** Groq (Llama 3.1 8B), Google Gemini 2.5 Flash Lite, HuggingFace embeddings,
  ChromaDB, LangGraph/LangChain.
- **Hosting:** Hugging Face Spaces (free Docker tier).
- *Free vs paid:* all core services used on **free tiers**; no paid models required to run.

---

## 9. Try It
1. Open **https://MoBkr-dosemate.hf.space** (works on any device).
2. Sign up → ask the chat about any medicine (or upload a medicine photo).
3. **Schedule** → add medicines → Generate → see the DDI-aware timeline.
4. **Today** → mark doses Taken/Snooze/Skip → earn points & badges.
5. **Profile** → enable reminders, view badge progress, switch language (English/العربية).

---

*DoseMate — take your meds, live your life. 💚*
