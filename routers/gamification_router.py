"""Points, badges and the app-wide leaderboard."""

from datetime import datetime, timedelta, date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db, User, DoseEvent
from auth import get_current_user
import gamification_service

router = APIRouter(prefix="/gamification", tags=["gamification"])


@router.get("/me")
def my_stats(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return gamification_service.user_stats(db, current_user)


@router.get("/history")
def history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Last 7 days adherence: taken vs total scheduled per day."""
    today = date.today()
    days = [(today - timedelta(days=i)) for i in range(6, -1, -1)]
    start = datetime.combine(days[0], datetime.min.time())
    events = db.query(DoseEvent).filter(
        DoseEvent.user_id == current_user.id,
        DoseEvent.scheduled_for >= start,
    ).all()

    by_day = {d: {"taken": 0, "total": 0} for d in days}
    for e in events:
        d = e.scheduled_for.date()
        if d in by_day:
            by_day[d]["total"] += 1
            if e.status == "taken":
                by_day[d]["taken"] += 1

    result = []
    for d in days:
        info = by_day[d]
        pct = round(info["taken"] * 100 / info["total"]) if info["total"] else 0
        result.append({
            "date": d.isoformat(),
            "label": d.strftime("%a"),
            "taken": info["taken"],
            "total": info["total"],
            "pct": pct,
        })
    return {"history": result}


@router.get("/leaderboard")
def leaderboard(period: str = Query("all", pattern="^(all|week|month)$"),
                current_user: User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    """App-wide ranking. period=all uses lifetime points; week/month rank by
    points earned from doses taken within the window."""
    if period == "all":
        users = db.query(User).order_by(User.points.desc()).limit(50).all()
        rows = [
            {"user_id": u.id, "name": u.name or "Anonymous", "points": u.points or 0}
            for u in users
        ]
    else:
        since = datetime.now() - timedelta(days=7 if period == "week" else 30)
        agg = (
            db.query(
                DoseEvent.user_id,
                func.coalesce(func.sum(DoseEvent.points_awarded), 0).label("pts"),
            )
            .filter(DoseEvent.status == "taken", DoseEvent.responded_at >= since)
            .group_by(DoseEvent.user_id)
            .order_by(func.sum(DoseEvent.points_awarded).desc())
            .limit(50)
            .all()
        )
        name_by_id = {
            u.id: u.name
            for u in db.query(User).filter(
                User.id.in_([a.user_id for a in agg] or [0])
            ).all()
        }
        rows = [
            {"user_id": a.user_id, "name": name_by_id.get(a.user_id) or "Anonymous",
             "points": int(a.pts)}
            for a in agg
        ]

    # attach rank + flag current user
    for i, row in enumerate(rows):
        row["rank"] = i + 1
        row["is_me"] = row["user_id"] == current_user.id

    return {"period": period, "leaderboard": rows}
