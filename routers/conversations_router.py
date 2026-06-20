"""Auth-aware conversation endpoints (/v2).

These mirror the existing public /conversation and /conversations endpoints but
scope them to the logged-in user. The original endpoints are left untouched so
the chat keeps working for anonymous use too.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import Optional

from database import get_db, Conversation, User
from auth import get_current_user

router = APIRouter(prefix="/v2", tags=["conversations-v2"])


@router.post("/conversation")
def create_conversation(current_user: User = Depends(get_current_user),
                        db: Session = Depends(get_db)):
    conversation = Conversation(user_id=current_user.id)
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return {"conversation_id": conversation.id}


@router.get("/conversations")
def get_conversations(current_user: User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    # Number conversations per-user (oldest = #1), independent of the global DB id.
    ordered_asc = db.query(Conversation).filter(
        Conversation.user_id == current_user.id
    ).order_by(Conversation.created_at.asc(), Conversation.id.asc()).all()

    result = []
    for i, c in enumerate(ordered_asc, start=1):
        result.append({
            "id": c.id,
            "number": i,
            "title": c.title or f"Consultation #{i}",
            "created_at": str(c.created_at),
        })
    result.reverse()  # newest first for display
    return {"conversations": result}
