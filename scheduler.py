"""Background scheduler that drives reminders and missed-dose handling.

Runs two jobs:
  * every minute  -> push reminders for due doses; mark overdue ones missed
  * daily 00:05   -> materialize the day's DoseEvent rows from schedules

Self-guarding: no-ops cleanly if APScheduler isn't installed, and refuses to
start twice (important under uvicorn --reload).
"""

from datetime import datetime, timedelta

import config
from database import SessionLocal, DoseEvent, User
from dose_service import materialize_all_users
import push_service

_scheduler = None


def _due_reminders_job():
    """Push reminders for doses that are due and not yet notified."""
    db = SessionLocal()
    try:
        now = datetime.now()
        window_start = now - timedelta(minutes=2)
        due = db.query(DoseEvent).filter(
            DoseEvent.status == "pending",
            DoseEvent.pushed == False,  # noqa: E712
            DoseEvent.scheduled_for <= now,
            DoseEvent.scheduled_for >= window_start - timedelta(hours=12),
        ).all()
        for dose in due:
            push_service.send_push_to_user(db, dose.user_id, {
                "title": "💊 Medication reminder",
                "body": f"Time to take your {dose.drug_name}.",
                "dose_id": dose.id,
                "url": "/today",
            })
            dose.pushed = True
        if due:
            db.commit()
    except Exception as e:
        print(f"[scheduler] reminder job error: {e}")
    finally:
        db.close()


def _missed_doses_job():
    """Mark overdue, unconfirmed doses as missed."""
    db = SessionLocal()
    try:
        cutoff = datetime.now() - timedelta(minutes=config.CAREGIVER_GRACE_MIN)
        overdue = db.query(DoseEvent).filter(
            DoseEvent.status == "pending",
            DoseEvent.scheduled_for <= cutoff,
        ).all()
        for dose in overdue:
            dose.status = "missed"
        if overdue:
            db.commit()
    except Exception as e:
        print(f"[scheduler] missed-dose job error: {e}")
    finally:
        db.close()


def _materialize_job():
    db = SessionLocal()
    try:
        materialize_all_users(db)
    except Exception as e:
        print(f"[scheduler] materialize job error: {e}")
    finally:
        db.close()


def start_scheduler():
    global _scheduler
    if _scheduler is not None and getattr(_scheduler, "running", False):
        return  # already started (e.g. reload)

    try:
        from apscheduler.schedulers.background import BackgroundScheduler
    except ImportError:
        print("[scheduler] APScheduler not installed; reminders disabled.")
        return

    _scheduler = BackgroundScheduler(daemon=True)
    _scheduler.add_job(_due_reminders_job, "interval", minutes=1, id="reminders")
    _scheduler.add_job(_missed_doses_job, "interval", minutes=1, id="missed")
    _scheduler.add_job(_materialize_job, "cron", hour=0, minute=5, id="materialize")
    _scheduler.start()
    print("[scheduler] started.")
