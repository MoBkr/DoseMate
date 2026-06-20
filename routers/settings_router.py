"""User settings (language)."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db, User
from auth import get_current_user

router = APIRouter(prefix="/settings", tags=["settings"])


class LanguageRequest(BaseModel):
    language: str


@router.put("/language")
def set_language(req: LanguageRequest, current_user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    if req.language not in ("en", "ar"):
        raise HTTPException(status_code=400, detail="language must be 'en' or 'ar'")
    current_user.language = req.language
    db.commit()
    return {"language": current_user.language}
