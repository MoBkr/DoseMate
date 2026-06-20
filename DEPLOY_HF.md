# Deploy DoseMate to Hugging Face Spaces 🚀

This gives you **one public link** (e.g. `https://your-name-dosemate.hf.space`) that
runs everything — chat + schedule + reminders + library — online, 24/7, free.

Everything is already prepared: `Dockerfile`, `.dockerignore`, `.gitignore`,
and the HF metadata header in `README.md`. You just create the Space and push.

---

## Step 1 — Create a Hugging Face account
Sign up (free) at https://huggingface.co/join

## Step 2 — Create a new Space
1. Go to https://huggingface.co/new-space
2. **Space name:** `dosemate`
3. **License:** mit
4. **SDK:** choose **Docker** → **Blank**
5. **Hardware:** `CPU basic` (free, 16 GB RAM — enough)
6. **Visibility:** Public (so anyone with the link can use it)
7. Click **Create Space**

## Step 3 — Add your secrets (API keys)
In the Space: **Settings → Variables and secrets → New secret**. Add these **secrets**:

| Name | Value |
|------|-------|
| `GROQ_API_KEY` | your Groq key (from console.groq.com) |
| `GOOGLE_API_KEY` | your Gemini key (from aistudio.google.com) |
| `JWT_SECRET` | any long random string |

**Optional — to enable Web Push reminders on the live site:** also add
| `VAPID_PUBLIC_KEY` | the 1-line value inside your local `vapid_public.txt` |
| `VAPID_PRIVATE_KEY` | the full contents of your local `vapid_private.pem` (multi-line is OK) |
| `VAPID_CLAIM_EMAIL` | `mailto:you@example.com` |

> Without the VAPID secrets the app still works fully — only OS push notifications are off
> (the in-app alarm still works).

## Step 4 — Push the code to the Space
A Space is just a git repo. From the project folder
(`c:\Users\EngMo\Desktop\PharmaChat-main\PharmaChat-main`):

```bash
# 1. create an access token first: huggingface.co/settings/tokens  (role: Write)

git init
git add .
git commit -m "Deploy DoseMate"
git branch -M main
git remote add space https://huggingface.co/spaces/<YOUR_USERNAME>/dosemate
git push space main
```

When git asks for a password, paste your **Hugging Face access token** (not your account password).
Username = your HF username.

> `.gitignore` already excludes your `.env`, `*.pem`, and database, so **no secrets get pushed**.

## Step 5 — Wait for the build
HF will build the Docker image automatically (installs Python deps, builds the
vector store, bundles the frontend). First build takes **~5–10 minutes** (it
downloads torch etc.). Watch the **Logs** tab. When it says *Running*, you're live.

## Step 6 — Share the link 🎉
Your app is at:
```
https://<YOUR_USERNAME>-dosemate.hf.space
```
Send that to anyone — they can sign up and use DoseMate in their browser.

---

## Notes
- **Database:** the live site uses SQLite inside the container. It resets if the
  Space restarts/rebuilds. For permanent data, enable HF **Persistent Storage**
  (paid) and set the secret `DATABASE_URL=sqlite:////data/pharmachat.db`.
- **HTTPS:** HF Spaces serve over HTTPS, so Web Push works for remote users
  (once you add the VAPID secrets in Step 3).
- **Updating:** make changes locally, then `git add . && git commit -m "update" && git push space main`.
  HF rebuilds automatically.
- **Cold start:** after inactivity the Space may sleep; the first visit wakes it
  (a few seconds).
