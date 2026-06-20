"""User medication list endpoints."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from sqlalchemy.orm import Session

from database import get_db, User, UserMedication
from auth import get_current_user
import medication_data

router = APIRouter(prefix="/medications", tags=["medications"])


class AddMedRequest(BaseModel):
    drug_name: str
    pack_quantity: Optional[int] = None


@router.get("/catalog")
def catalog():
    """All drugs available in the knowledge base, for the picker UI."""
    return {"drugs": medication_data.list_drugs()}


@router.get("/info/{drug_name}")
def drug_info(drug_name: str):
    """Full structured info for one medicine — for the Medicines Library."""
    rec = medication_data.resolve_drug(drug_name)
    if not rec:
        raise HTTPException(status_code=404, detail="Drug not found")
    return {
        "drug_name": rec.get("drug_name"),
        "generic_name": rec.get("generic_name"),
        "drug_class": rec.get("drug_class"),
        "uses": rec.get("uses", []),
        "usual_adult_dose": rec.get("usual_adult_dose"),
        "usual_adult_frequency": rec.get("usual_adult_frequency"),
        "meal_relation": rec.get("meal_relation"),
        "administration_instructions": rec.get("administration_instructions"),
        "missed_dose_instructions": rec.get("missed_dose_instructions"),
        "common_side_effects": rec.get("common_side_effects", []),
        "serious_side_effects": rec.get("serious_side_effects", []),
        "major_drug_interactions": [
            {"interacting_drug": i.get("interacting_drug"), "severity": i.get("severity"),
             "clinical_effect": i.get("clinical_effect")}
            for i in rec.get("major_drug_interactions", []) or []
        ],
        "warnings": rec.get("warnings", []),
        "storage_instructions": rec.get("storage_instructions"),
    }


@router.get("/mine")
def my_meds(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    meds = db.query(UserMedication).filter(
        UserMedication.user_id == current_user.id
    ).order_by(UserMedication.created_at).all()
    return {
        "medications": [
            {
                "id": m.id,
                "drug_name": m.drug_name,
                "doses_per_day": m.doses_per_day,
                "meal_relation": m.meal_relation_cached,
                "pack_quantity": m.pack_quantity,
            }
            for m in meds
        ]
    }


@router.post("/mine")
def add_med(req: AddMedRequest, current_user: User = Depends(get_current_user),
            db: Session = Depends(get_db)):
    rec = medication_data.resolve_drug(req.drug_name)
    if not rec:
        raise HTTPException(status_code=404, detail=f"Drug '{req.drug_name}' not found in database")

    canonical = rec.get("drug_name")
    existing = db.query(UserMedication).filter(
        UserMedication.user_id == current_user.id,
        UserMedication.drug_name == canonical,
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="Medication already added")

    med = UserMedication(
        user_id=current_user.id,
        drug_name=canonical,
        meal_relation_cached=rec.get("meal_relation"),
        pack_quantity=req.pack_quantity,
    )
    db.add(med)
    db.commit()
    db.refresh(med)
    return {"id": med.id, "drug_name": med.drug_name}


@router.delete("/mine/{med_id}")
def delete_med(med_id: int, current_user: User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    med = db.query(UserMedication).filter(
        UserMedication.id == med_id,
        UserMedication.user_id == current_user.id,
    ).first()
    if not med:
        raise HTTPException(status_code=404, detail="Medication not found")
    db.delete(med)
    db.commit()
    return {"success": True}
