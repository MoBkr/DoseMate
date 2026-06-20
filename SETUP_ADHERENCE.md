# PharmaChat — Medication Adherence Layer (Setup)

This document covers ONLY the new medication-adherence features (accounts,
DDI-aware schedule, Web Push reminders, gamification, caregiver email,
bilingual UI). The original chat setup is unchanged.

## 1. Install new dependencies

```bash
pip install -r requirements.txt          # adds jose, passlib, pywebpush, py-vapid, apscheduler, rapidfuzz
cd frontend && npm install               # adds react-router-dom
```

## 2. Generate VAPID keys (for Web Push)

```bash
# py-vapid is installed with the requirements above
vapid --gen           # creates private_key.pem / public_key.pem
vapid --applicationServerKey   # prints the base64 public key for the browser
```

Or generate programmatically:

```python
from py_vapid import Vapid01
v = Vapid01(); v.generate_keys()
print("PRIVATE:", v.private_pem().decode())
print("PUBLIC :", v.public_key_urlsafe_base64())   # use this as VAPID_PUBLIC_KEY
```

## 3. Add these to your `.env`

```env
# Auth
JWT_SECRET=replace-with-a-long-random-string
JWT_ALG=HS256
JWT_EXPIRE_MIN=43200

# Web Push
VAPID_PUBLIC_KEY=<urlsafe base64 public key>
VAPID_PRIVATE_KEY=<private key (PEM or base64)>
VAPID_CLAIM_EMAIL=mailto:you@example.com

# Caregiver email (Gmail app-password example)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your-16-char-app-password
SMTP_FROM=you@gmail.com

# Behaviour
CAREGIVER_GRACE_MIN=30          # minutes before an unconfirmed dose is "missed"
FRONTEND_URL=http://localhost:5173
```

> All values have safe dev defaults in `config.py`. If VAPID/SMTP are blank the
> app still runs — push and email simply become logged no-ops.

## 4. Run

```bash
uvicorn main:app --reload        # backend  (creates the new tables automatically)
cd frontend && npm run dev       # frontend → http://localhost:5173
```

On first load you'll be redirected to `/login`. Sign up, then use the sidebar:
Dashboard · Chat · Schedule · Today's Doses · Leaderboard · Profile.

## 5. Quick test flow

1. **Sign up** → lands on Dashboard.
2. **Schedule**: add `Warfarin` + `Aspirin` + `Ibuprofen` → *Generate*.
   - You should see a **HIGH** interaction warning (Warfarin↔Aspirin) and the
     Aspirin↔Ibuprofen pair auto-spaced by 8h.
   - Add `Metformin` ("with meals") → its doses snap to meal times.
3. **Today's Doses**: mark a dose *Taken* → points awarded + caregiver email
   (if SMTP set). *Skip* shows the drug's missed-dose guidance. *Snooze*
   reschedules it 15 min later.
4. **Profile** → set caregiver email, **Enable reminders** (accept the browser
   prompt), switch language to العربية (UI flips to RTL).
5. **Leaderboard**: create a second account to see ranking; toggle week/month/all.

### Testing Web Push fast
Web Push works on `http://localhost` (secure context, no HTTPS needed).
After enabling reminders, the per-minute scheduler pushes any dose whose time
has arrived. To test immediately, add a schedule entry near the current time
(or snooze a dose by 1 minute) and wait for the OS notification from `sw.js`.

## What was added (all additive — chat untouched)

**Backend:** `config.py`, `auth.py`, `medication_data.py`, `schedule_service.py`,
`dose_service.py`, `push_service.py`, `email_service.py`, `gamification_service.py`,
`scheduler.py`, `routers/` (auth, medications, schedule, notifications,
gamification, caregiver, conversations-v2). New models in `database.py`.
`main.py` only gained router registrations + a startup hook.

**Frontend:** `AppShell.jsx`, `auth/AuthContext.jsx`, `i18n/`, `push.js`,
`public/sw.js`, `components/{ProtectedRoute,Layout}.jsx`, `pages/` (Login, Signup,
Dashboard, ScheduleBuilder, Today, Leaderboard, Profile). `Sidebar.jsx` gained
real navigation + logout; `main.jsx` was wrapped with Router/Auth/i18n providers;
`api.js` gained new calls + an auth interceptor.
