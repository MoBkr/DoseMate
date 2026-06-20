"""Generate TECHNICAL_DOCUMENTATION.docx for DoseMate."""
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

GREEN = RGBColor(0x16, 0xA3, 0x4A)
DARK = RGBColor(0x0F, 0x17, 0x2A)
GRAY = RGBColor(0x47, 0x55, 0x69)

doc = Document()

# base style
normal = doc.styles["Normal"]
normal.font.name = "Calibri"
normal.font.size = Pt(10.5)
normal.font.color.rgb = RGBColor(0x1f, 0x29, 0x37)

for h, sz in (("Heading 1", 17), ("Heading 2", 13), ("Heading 3", 11.5)):
    st = doc.styles[h]
    st.font.name = "Calibri"
    st.font.size = Pt(sz)
    st.font.color.rgb = GREEN if h == "Heading 1" else DARK
    st.font.bold = True


def code(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(8)
    run = p.add_run(text)
    run.font.name = "Consolas"
    run.font.size = Pt(9)
    run.font.color.rgb = RGBColor(0x0b, 0x3d, 0x2e)
    # light shading
    pPr = p._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:fill"), "F1F5F9")
    pPr.append(shd)
    return p


def bullets(items):
    for it in items:
        doc.add_paragraph(it, style="List Bullet")


def table(headers, rows):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Light Grid Accent 1"
    t.alignment = WD_TABLE_ALIGNMENT.LEFT
    for i, h in enumerate(headers):
        c = t.rows[0].cells[i]
        c.text = ""
        r = c.paragraphs[0].add_run(h)
        r.bold = True
        r.font.size = Pt(9.5)
    for row in rows:
        cells = t.add_row().cells
        for i, v in enumerate(row):
            cells[i].text = ""
            r = cells[i].paragraphs[0].add_run(str(v))
            r.font.size = Pt(9.5)
    doc.add_paragraph()
    return t


# ---------------- Cover ----------------
title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = title.add_run("DoseMate")
r.font.size = Pt(34); r.font.bold = True; r.font.color.rgb = GREEN
sub = doc.add_paragraph(); sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = sub.add_run("Technical Documentation"); r.font.size = Pt(15); r.font.color.rgb = DARK
tag = doc.add_paragraph(); tag.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = tag.add_run("AI-Powered Medication Companion  ·  Chat · DDI-Aware Scheduling · Reminders · Gamification")
r.font.size = Pt(10.5); r.font.color.rgb = GRAY; r.italic = True
link = doc.add_paragraph(); link.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = link.add_run("Live: https://MoBkr-dosemate.hf.space")
r.font.size = Pt(10.5); r.font.color.rgb = GREEN; r.bold = True
doc.add_paragraph()

# ---------------- 1. Overview ----------------
doc.add_heading("1. Overview", level=1)
doc.add_paragraph(
    "DoseMate is a full-stack, AI-powered web application that helps patients and caregivers "
    "understand, schedule, and stay consistent with their medications. It combines a multimodal "
    "medical chatbot (text + image), a drug-interaction-aware scheduling engine, background "
    "reminders, and adherence gamification — delivered through a responsive, bilingual "
    "(English/Arabic) interface and deployed as a single public web app."
)
doc.add_heading("Problem", level=2)
doc.add_paragraph(
    "Roughly half of patients do not take long-term medications as prescribed — they forget "
    "doses, misunderstand instructions, or unknowingly combine drugs that interact dangerously. "
    "DoseMate turns that confusion into clarity with grounded answers, a safe daily plan, timely "
    "reminders, and motivation to stay consistent."
)

# ---------------- 2. Architecture ----------------
doc.add_heading("2. System Architecture", level=1)
doc.add_paragraph(
    "DoseMate is a split system unified behind one server in production: a Python/FastAPI backend "
    "that hosts the AI pipeline and REST API, and a React single-page application. In deployment, "
    "FastAPI also serves the built React app, so the whole product runs from one HTTPS origin."
)
code(
    "Browser (React SPA)\n"
    "      | HTTPS / REST (JSON)\n"
    "FastAPI backend  ----------------------------------------\n"
    "  |-- Auth (JWT)            |-- Scheduler (APScheduler)\n"
    "  |-- REST routers          |-- Web Push (VAPID)\n"
    "  |-- LangGraph AI pipeline -> ChromaDB (vector store)\n"
    "  |-- SQLAlchemy ORM        -> SQLite / PostgreSQL\n"
    "External model APIs: Groq (Llama 3.1)  ·  Google Gemini (vision)"
)

# ---------------- 3. Tech stack ----------------
doc.add_heading("3. Technology Stack", level=1)
table(["Layer", "Technologies"], [
    ["Languages", "Python, JavaScript (JSX), HTML, CSS, SQL"],
    ["Backend", "FastAPI, Uvicorn, SQLAlchemy, Pydantic, APScheduler"],
    ["AI orchestration", "LangGraph, LangChain"],
    ["LLM", "Groq — Llama 3.1 8B Instant"],
    ["Vision", "Google Gemini 2.5 Flash Lite"],
    ["Embeddings", "HuggingFace all-MiniLM-L6-v2 (local)"],
    ["Vector DB", "ChromaDB"],
    ["Database", "SQLite (deploy) / PostgreSQL-ready"],
    ["Auth", "python-jose (JWT), bcrypt"],
    ["Push", "pywebpush + py-vapid, Service Workers"],
    ["Frontend", "React 19, Vite, React Router, Axios, Lucide"],
    ["Deployment", "Docker, Hugging Face Spaces"],
])

# ---------------- 4. AI pipeline ----------------
doc.add_heading("4. AI Pipeline (LangGraph Multi-Agent)", level=1)
doc.add_paragraph(
    "The conversational core is a 4-agent stateful graph built with LangGraph. A conditional edge "
    "at the entry point routes each request based on whether the input is an image or text."
)
doc.add_heading("Agents", level=2)
table(["Agent", "Model", "Responsibility"], [
    ["Vision Agent", "Gemini 2.5 Flash Lite", "Identify the medicine name from an uploaded photo"],
    ["Rewrite Agent", "Groq Llama 3.1", "Rewrite/translate the query, resolve references (“it”, “its side effects”)"],
    ["Retriever Agent", "ChromaDB + MiniLM", "Semantic search for the top-k most relevant knowledge chunks"],
    ["Response Agent", "Groq Llama 3.1", "Generate a grounded, plain-language answer in the user’s language"],
])
doc.add_paragraph(
    "The Response Agent receives the user’s original wording (so it replies in the same language, "
    "e.g. Arabic) together with the retrieved content, and is constrained by a system prompt that "
    "forbids diagnosis or prescription changes and bars meta-commentary."
)

# ---------------- 5. RAG ----------------
doc.add_heading("5. Retrieval-Augmented Generation & Knowledge Base", level=1)
doc.add_paragraph(
    "Answers are grounded in a curated knowledge base (medicines.json) of 18 medications compiled "
    "from public authoritative sources (MedlinePlus/NLM, Drugs.com). Each drug is split into "
    "semantic chunks (uses, side effects, warnings, dosage, interactions, monitoring, symptoms), "
    "embedded with all-MiniLM-L6-v2, and stored in ChromaDB."
)
bullets([
    "Ingestion produces 164 chunks across 18 drugs (build_chroma.py).",
    "Retriever fetches top-6 chunks per query for focused, grounded answers.",
    "If the knowledge base lacks the answer, the assistant says so instead of inventing one.",
])

# ---------------- 6. Scheduling ----------------
doc.add_heading("6. DDI-Aware Scheduling Algorithm", level=1)
doc.add_paragraph(
    "The scheduler converts a user’s medication list into a safe daily plan using a hybrid of LLM "
    "extraction and a deterministic constraint engine — auditable, not a black box."
)
doc.add_heading("Pass A — LLM extraction", level=2)
doc.add_paragraph(
    "For each drug, the LLM extracts a structured dosing profile from its record: doses per day, "
    "meal timing, and an even/meal spacing hint. A regex fallback parses the usual-frequency text "
    "if the LLM output is unusable."
)
doc.add_heading("Pass B — deterministic placement + DDI gaps", level=2)
bullets([
    "Anchor times: breakfast 08:00, lunch 13:00, dinner 19:00, bedtime 22:00; even-spread templates per dose count.",
    "Meal-bound drugs snap to meal anchors; free drugs use the even-spread template.",
    "Drug–Drug Interaction pairs are detected by matching each drug’s name/generic against other drugs’ interaction strings.",
    "For pairs with a numeric recommended gap, a relaxation pass shifts the lower-priority dose later until the gap is satisfied (within waking hours).",
    "High-severity pairs with no known safe gap are NOT auto-spaced — they raise a prominent warning to consult a pharmacist.",
])
doc.add_paragraph(
    "Output: an ordered timeline of {time, drug, meal note} plus interaction warnings, each flagged "
    "as auto-spaced or requiring manual/professional separation."
)

# ---------------- 7. API ----------------
doc.add_heading("7. Backend API Reference (selected)", level=1)
table(["Method", "Endpoint", "Purpose"], [
    ["POST", "/auth/signup, /auth/login", "Create account / log in (returns JWT)"],
    ["GET", "/auth/me", "Current user"],
    ["POST", "/chat", "Multimodal chat (text and/or image)"],
    ["POST", "/v2/conversation, GET /v2/conversations", "Per-user conversations"],
    ["GET", "/medications/catalog, /medications/info/{name}", "Drug catalog & full drug info"],
    ["POST/GET", "/medications/mine", "User’s medication list"],
    ["POST", "/schedule/generate", "Generate DDI-aware schedule"],
    ["GET", "/schedule/, /schedule/today, /schedule/export.ics", "Schedule, today’s doses, calendar export"],
    ["POST", "/notifications/dose/{id}/respond", "Taken / Snooze / Skip"],
    ["POST/GET", "/notifications/subscribe, /status, /test", "Web Push subscription & test"],
    ["GET", "/gamification/me, /leaderboard, /history", "Points, badges, leaderboard, weekly adherence"],
    ["PUT", "/settings/language", "Language preference"],
])

# ---------------- 8. Data model ----------------
doc.add_heading("8. Data Model", level=1)
table(["Table", "Key fields"], [
    ["users", "id, email, password_hash, name, language, points"],
    ["conversations / messages", "per-user chat history (text + image path)"],
    ["user_medications", "user_id, drug_name, doses_per_day, meal_relation"],
    ["schedule_entries", "user_id, drug_name, dose_time (HH:MM), meal_note"],
    ["dose_events", "scheduled_for, status (pending/taken/snoozed/skipped/missed), points_awarded"],
    ["push_subscriptions", "endpoint, p256dh, auth (Web Push)"],
    ["badges", "user_id, code, awarded_at (unique per user+code)"],
])

# ---------------- 9. Reminders ----------------
doc.add_heading("9. Reminders: Web Push + Scheduler", level=1)
bullets([
    "APScheduler runs a per-minute job that pushes reminders for due doses and flags overdue ones as missed.",
    "A daily job materializes each day’s dose events from the user’s schedule.",
    "Web Push uses a Service Worker + VAPID keys (pywebpush); reminders arrive even when the tab is closed.",
    "An in-app alarm (modal + sound) fires while the app is open — works without push permission.",
])

# ---------------- 10. Gamification ----------------
doc.add_heading("10. Gamification", level=1)
bullets([
    "+10 points for an on-time dose, +5 if late; consecutive-day streaks.",
    "9 badges across doses / streak / points milestones, each with a live progress bar.",
    "App-wide leaderboard with all-time / weekly / monthly windows.",
    "Celebration animation on badge unlock; points animation on dose taken.",
])

# ---------------- 11. Frontend ----------------
doc.add_heading("11. Frontend Architecture", level=1)
doc.add_paragraph(
    "React 19 SPA with React Router. A shared design system (theme.jsx) drives a consistent, "
    "fully responsive UI (mobile drawer navigation, fluid grids). A lightweight i18n context "
    "provides English/Arabic with RTL switching. An Axios interceptor attaches the JWT and handles "
    "401s. A Service Worker enables Web Push and notification deep-linking."
)
table(["Area", "Files"], [
    ["Pages", "Login, Signup, Dashboard, ScheduleBuilder, Today, MedsLibrary, Leaderboard, Profile"],
    ["Components", "Sidebar (responsive drawer), DoseReminder (alarm), Celebration, HelpGuide"],
    ["Core", "AuthContext, I18nContext, theme.jsx, api.js, push.js, useMediaQuery"],
])

# ---------------- 12. Security ----------------
doc.add_heading("12. Authentication & Security", level=1)
bullets([
    "JWT bearer tokens (python-jose); passwords hashed with bcrypt.",
    "Per-user data isolation; protected routes require a valid token.",
    "Secrets (API keys, VAPID, JWT secret) injected via environment variables; never committed (.gitignore).",
    "CORS configured; HTTPS in deployment.",
])

# ---------------- 13. Responsible AI ----------------
doc.add_heading("13. Responsible AI Safeguards", level=1)
bullets([
    "Risk addressed: medical misinformation (LLM hallucination) and over-reliance.",
    "Mitigation: RAG grounding — answers only from verified sources; says “I don’t have that” when missing.",
    "The AI never diagnoses and never tells a user to start/stop/change a prescription.",
    "Safe-by-default scheduling: high-severity interactions with no safe gap are flagged, not guessed.",
    "Human-in-the-loop: final clinical judgment stays with a pharmacist/doctor.",
    "Persistent disclaimer: “DoseMate is a helpful assistant, not a substitute for your pharmacist or doctor.”",
])

# ---------------- 14. Deployment ----------------
doc.add_heading("14. Deployment", level=1)
doc.add_paragraph(
    "A multi-stage Docker image builds the React frontend, installs the Python backend, builds the "
    "ChromaDB vector store at image-build time, and serves everything via Uvicorn on port 7860. "
    "It is deployed to Hugging Face Spaces (free Docker tier) behind one public HTTPS URL. Secrets "
    "are provided as Space secrets."
)
code(
    "Stage 1 (node): npm ci && npm run build  ->  frontend/dist\n"
    "Stage 2 (python): pip install -r requirements.txt\n"
    "                  python build_chroma.py        # bake vector store\n"
    "                  uvicorn main:app --host 0.0.0.0 --port 7860"
)

# ---------------- 15. Local setup ----------------
doc.add_heading("15. Local Setup", level=1)
code(
    "# Backend\n"
    "pip install -r requirements.txt\n"
    "# .env: GROQ_API_KEY, GOOGLE_API_KEY, JWT_SECRET, VAPID_* (optional)\n"
    "python build_chroma.py\n"
    "uvicorn main:app --reload\n\n"
    "# Frontend\n"
    "cd frontend && npm install && npm run dev"
)

# ---------------- 16. Future work ----------------
doc.add_heading("16. Future Work", level=1)
bullets([
    "Expand the knowledge base to hundreds of medications.",
    "Add a Medication-Assistance Navigator: guided intake that interprets eligibility for "
    "prescription-assistance programs and surfaces actionable next steps.",
    "Voice interaction for elderly users; pharmacy/EHR integrations; richer multilingual support.",
])

doc.add_paragraph()
foot = doc.add_paragraph()
foot.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = foot.add_run("DoseMate — take your meds, live your life.")
r.italic = True; r.font.color.rgb = GREEN; r.font.size = Pt(10)

doc.save("TECHNICAL_DOCUMENTATION.docx")
print("Saved TECHNICAL_DOCUMENTATION.docx")
