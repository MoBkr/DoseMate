"""Web Push subscription + dose response (taken / snooze / skip) endpoints."""

from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from sqlalchemy.orm import Session

import config
from database import get_db, User, DoseEvent, PushSubscription, ScheduleEntry
from auth import get_current_user
import gamification_service
import medication_data

router = APIRouter(prefix="/notifications", tags=["notifications"])


class PushKeys(BaseModel):
    p256dh: str
    auth: str


class SubscribeRequest(BaseModel):
    endpoint: str
    keys: PushKeys


class RespondRequest(BaseModel):
    action: str                      # taken | snooze | skip
    snooze_minutes: Optional[int] = 15


@router.get("/vapid-public-key")
def vapid_public_key():
    return {"public_key": config.VAPID_PUBLIC_KEY}


@router.get("/status")
def push_status(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    subs = db.query(PushSubscription).filter(
        PushSubscription.user_id == current_user.id
    ).count()
    return {
        "push_configured": config.PUSH_CONFIGURED,
        "subscriptions": subs,
    }


@router.post("/test")
def test_push(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Send an immediate test reminder to the user's devices."""
    import push_service
    subs = db.query(PushSubscription).filter(
        PushSubscription.user_id == current_user.id
    ).count()
    if subs == 0:
        return {"sent": 0, "push_configured": config.PUSH_CONFIGURED,
                "message": "No device subscribed yet. Click 'Enable reminders' first."}
    sent = push_service.send_push_to_user(db, current_user.id, {
        "title": "🔔 Test reminder",
        "body": "This is what a medication reminder looks like!",
        "url": "/today",
    })
    return {"sent": sent, "push_configured": config.PUSH_CONFIGURED}


@router.post("/subscribe")
def subscribe(req: SubscribeRequest, current_user: User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    existing = db.query(PushSubscription).filter(
        PushSubscription.endpoint == req.endpoint
    ).first()
    if existing:
        existing.user_id = current_user.id
        existing.p256dh = req.keys.p256dh
        existing.auth = req.keys.auth
    else:
        db.add(PushSubscription(
            user_id=current_user.id,
            endpoint=req.endpoint,
            p256dh=req.keys.p256dh,
            auth=req.keys.auth,
        ))
    db.commit()
    return {"success": True}


class UnsubscribeRequest(BaseModel):
    endpoint: str


@router.post("/unsubscribe")
def unsubscribe(req: UnsubscribeRequest, current_user: User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    db.query(PushSubscription).filter(
        PushSubscription.endpoint == req.endpoint,
        PushSubscription.user_id == current_user.id,
    ).delete()
    db.commit()
    return {"success": True}


@router.post("/dose/{dose_id}/respond")
def respond(dose_id: int, req: RespondRequest,
            current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    dose = db.query(DoseEvent).filter(
        DoseEvent.id == dose_id,
        DoseEvent.user_id == current_user.id,
    ).first()
    if not dose:
        raise HTTPException(status_code=404, detail="Dose not found")

    action = (req.action or "").lower()

    if action == "taken":
        dose.status = "taken"
        dose.responded_at = datetime.now()
        reward = gamification_service.award_for_dose(db, current_user, dose)
        return {"status": "taken", **reward}

    if action == "snooze":
        minutes = req.snooze_minutes or 15
        dose.status = "snoozed"
        dose.responded_at = datetime.now()
        # create a fresh pending dose later
        new_time = datetime.now() + timedelta(minutes=minutes)
        new_dose = DoseEvent(
            user_id=current_user.id,
            schedule_entry_id=dose.schedule_entry_id,
            drug_name=dose.drug_name,
            scheduled_for=new_time,
            status="pending",
        )
        db.add(new_dose)
        db.commit()
        db.refresh(new_dose)
        return {
            "status": "snoozed",
            "new_dose_id": new_dose.id,
            "new_time": new_time.strftime("%H:%M"),
        }

    if action == "skip":
        dose.status = "skipped"
        dose.responded_at = datetime.now()
        db.commit()
        guidance = medication_data.get_missed_dose_instructions(dose.drug_name)
        return {
            "status": "skipped",
            "missed_dose_guidance": guidance
            or "Skip the missed dose and continue your regular schedule. Do not double up.",
        }

    raise HTTPException(status_code=400, detail="action must be taken, snooze, or skip")
