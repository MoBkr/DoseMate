"""Schedule generation + viewing endpoints."""

from datetime import datetime, date, timedelta

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from sqlalchemy.orm import Session

from database import get_db, User, UserMedication, ScheduleEntry, DoseEvent
from auth import get_current_user
import schedule_service
import medication_data
from dose_service import materialize_day

router = APIRouter(prefix="/schedule", tags=["schedule"])


def _drug_names_for_user(user: User, db: Session):
    return [
        m.drug_name
        for m in db.query(UserMedication).filter(
            UserMedication.user_id == user.id
        ).all()
    ]


@router.post("/generate")
def generate(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """(Re)generate the schedule from the user's current medication list."""
    drug_names = _drug_names_for_user(current_user, db)
    if not drug_names:
        return {"timeline": [], "warnings": [], "message": "No medications added yet."}

    result = schedule_service.generate_schedule(drug_names)

    # cache doses_per_day onto user medications
    for med in db.query(UserMedication).filter(UserMedication.user_id == current_user.id).all():
        info = result["per_drug"].get(med.drug_name)
        if info:
            med.doses_per_day = info.get("doses_per_day")

    # replace existing schedule entries + their future pending events
    db.query(ScheduleEntry).filter(ScheduleEntry.user_id == current_user.id).delete()
    db.query(DoseEvent).filter(
        DoseEvent.user_id == current_user.id,
        DoseEvent.status == "pending",
    ).delete()

    med_by_name = {
        m.drug_name: m
        for m in db.query(UserMedication).filter(
            UserMedication.user_id == current_user.id
        ).all()
    }

    for item in result["timeline"]:
        med = med_by_name.get(item["drug_name"])
        db.add(ScheduleEntry(
            user_id=current_user.id,
            user_medication_id=med.id if med else None,
            drug_name=item["drug_name"],
            dose_time=item["time"],
            meal_note=item.get("meal_note"),
        ))
    db.commit()

    # materialize today's dose events so the Today view is populated immediately
    materialize_day(db, current_user.id, date.today())

    return {"timeline": result["timeline"], "warnings": result["warnings"]}


@router.get("/")
def get_schedule(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    entries = db.query(ScheduleEntry).filter(
        ScheduleEntry.user_id == current_user.id
    ).order_by(ScheduleEntry.dose_time).all()
    timeline = [
        {"id": e.id, "time": e.dose_time, "drug_name": e.drug_name, "meal_note": e.meal_note}
        for e in entries
    ]
    warnings = medication_data.find_ddi_pairs(_drug_names_for_user(current_user, db))
    return {"timeline": timeline, "warnings": warnings}


@router.get("/today")
def get_today(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # make sure today's events exist
    materialize_day(db, current_user.id, date.today())

    start = datetime.combine(date.today(), datetime.min.time())
    end = start + timedelta(days=1)
    events = db.query(DoseEvent).filter(
        DoseEvent.user_id == current_user.id,
        DoseEvent.scheduled_for >= start,
        DoseEvent.scheduled_for < end,
    ).order_by(DoseEvent.scheduled_for).all()

    return {
        "doses": [
            {
                "id": e.id,
                "drug_name": e.drug_name,
                "scheduled_for": e.scheduled_for.isoformat(),
                "time": e.scheduled_for.strftime("%H:%M"),
                "status": e.status,
            }
            for e in events
        ]
    }


@router.get("/export.ics")
def export_ics(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Phase 7 — export the daily schedule as a recurring iCalendar feed."""
    entries = db.query(ScheduleEntry).filter(
        ScheduleEntry.user_id == current_user.id
    ).order_by(ScheduleEntry.dose_time).all()

    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//PharmaChat//Medication Schedule//EN",
        "CALSCALE:GREGORIAN",
    ]
    today = date.today()
    for e in entries:
        hour, minute = (int(x) for x in e.dose_time.split(":"))
        dt = datetime.combine(today, datetime.min.time()).replace(hour=hour, minute=minute)
        dtstart = dt.strftime("%Y%m%dT%H%M%S")
        summary = f"Take {e.drug_name}"
        if e.meal_note:
            summary += f" ({e.meal_note})"
        lines += [
            "BEGIN:VEVENT",
            f"UID:pharmachat-{current_user.id}-{e.id}@pharmachat",
            f"DTSTART:{dtstart}",
            "DURATION:PT15M",
            "RRULE:FREQ=DAILY",
            f"SUMMARY:{summary}",
            "BEGIN:VALARM",
            "TRIGGER:PT0M",
            "ACTION:DISPLAY",
            f"DESCRIPTION:{summary}",
            "END:VALARM",
            "END:VEVENT",
        ]
    lines.append("END:VCALENDAR")

    return Response(
        content="\r\n".join(lines),
        media_type="text/calendar",
        headers={"Content-Disposition": "attachment; filename=pharmachat-schedule.ics"},
    )
