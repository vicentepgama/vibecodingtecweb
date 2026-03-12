from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from .. import models, schemas
from ..database import get_db
from ..auth import verify_password, hash_password, create_access_token

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=schemas.OrganizerOut)
def register(data: schemas.OrganizerCreate, db: Session = Depends(get_db)):
    existing = db.query(models.Organizer).filter(models.Organizer.email == data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    organizer = models.Organizer(
        email=data.email,
        name=data.name,
        hashed_password=hash_password(data.password),
    )
    db.add(organizer)
    db.commit()
    db.refresh(organizer)
    return organizer


@router.post("/login", response_model=schemas.Token)
def login(data: schemas.OrganizerLogin, db: Session = Depends(get_db)):
    organizer = db.query(models.Organizer).filter(models.Organizer.email == data.email).first()
    if not organizer or not verify_password(data.password, organizer.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token({"sub": organizer.id})
    return {"access_token": token, "token_type": "bearer", "organizer": organizer}
