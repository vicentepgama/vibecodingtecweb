import random
import string
import qrcode
import io
import base64
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from typing import List
from .. import models, schemas
from ..database import get_db
from ..auth import get_current_organizer

router = APIRouter(prefix="/api/tournaments", tags=["tournaments"])


def generate_code(length=6):
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=length))


def generate_qr_base64(data: str) -> str:
    qr = qrcode.QRCode(version=1, box_size=10, border=4)
    qr.add_data(data)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode()


def serialize_tournament(t: models.Tournament) -> dict:
    return {
        "id": t.id,
        "name": t.name,
        "code": t.code,
        "buy_in": t.buy_in,
        "rebuy_amount": t.rebuy_amount,
        "max_seats_per_table": t.max_seats_per_table,
        "players_for_final_table": t.players_for_final_table,
        "status": t.status.value,
        "current_level": t.current_level,
        "time_remaining_seconds": t.time_remaining_seconds,
        "is_running": t.is_running,
        "total_prize_pool": t.total_prize_pool,
        "active_players_count": t.active_players_count,
        "created_at": t.created_at.isoformat(),
        "blind_levels": [
            {
                "id": bl.id,
                "level_number": bl.level_number,
                "small_blind": bl.small_blind,
                "big_blind": bl.big_blind,
                "ante": bl.ante,
                "duration_minutes": bl.duration_minutes,
                "is_break": bl.is_break,
            }
            for bl in sorted(t.blind_levels, key=lambda x: x.level_number)
        ],
        "prize_positions": [
            {
                "id": pp.id,
                "position": pp.position,
                "percentage": pp.percentage,
            }
            for pp in sorted(t.prize_positions, key=lambda x: x.position)
        ],
    }


@router.post("", response_model=dict)
def create_tournament(
    data: schemas.TournamentCreate,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    # Generate unique code
    code = generate_code()
    while db.query(models.Tournament).filter(models.Tournament.code == code).first():
        code = generate_code()

    t = models.Tournament(
        name=data.name,
        code=code,
        organizer_id=organizer.id,
        buy_in=data.buy_in,
        rebuy_amount=data.rebuy_amount,
        max_seats_per_table=data.max_seats_per_table,
        players_for_final_table=data.players_for_final_table,
    )
    db.add(t)
    db.flush()

    for bl in data.blind_levels:
        db.add(models.BlindLevel(tournament_id=t.id, **bl.model_dump()))

    for pp in data.prize_positions:
        db.add(models.PrizePosition(tournament_id=t.id, **pp.model_dump()))

    # Set initial timer from level 1
    if data.blind_levels:
        first = min(data.blind_levels, key=lambda x: x.level_number)
        t.time_remaining_seconds = first.duration_minutes * 60

    db.commit()
    db.refresh(t)
    return serialize_tournament(t)


@router.get("", response_model=List[dict])
def list_tournaments(
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    tournaments = (
        db.query(models.Tournament)
        .filter(models.Tournament.organizer_id == organizer.id)
        .order_by(models.Tournament.created_at.desc())
        .all()
    )
    return [serialize_tournament(t) for t in tournaments]


@router.get("/{tournament_id}", response_model=dict)
def get_tournament(
    tournament_id: int,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    t = db.query(models.Tournament).filter(
        models.Tournament.id == tournament_id,
        models.Tournament.organizer_id == organizer.id,
    ).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    return serialize_tournament(t)


@router.get("/by-code/{code}", response_model=dict)
def get_tournament_by_code(code: str, db: Session = Depends(get_db)):
    t = db.query(models.Tournament).filter(models.Tournament.code == code.upper()).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    return serialize_tournament(t)


@router.get("/{tournament_id}/qr")
def get_qr(
    tournament_id: int,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    t = db.query(models.Tournament).filter(
        models.Tournament.id == tournament_id,
        models.Tournament.organizer_id == organizer.id,
    ).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    qr_b64 = generate_qr_base64(t.code)
    return {"qr_base64": qr_b64, "code": t.code}


@router.post("/{tournament_id}/start")
def start_tournament(
    tournament_id: int,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    t = db.query(models.Tournament).filter(
        models.Tournament.id == tournament_id,
        models.Tournament.organizer_id == organizer.id,
    ).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    if t.status == models.TournamentStatus.FINISHED:
        raise HTTPException(status_code=400, detail="Tournament already finished")
    t.status = models.TournamentStatus.ACTIVE
    db.commit()
    db.refresh(t)
    return serialize_tournament(t)


@router.delete("/{tournament_id}")
def delete_tournament(
    tournament_id: int,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    t = db.query(models.Tournament).filter(
        models.Tournament.id == tournament_id,
        models.Tournament.organizer_id == organizer.id,
    ).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    db.delete(t)
    db.commit()
    return {"ok": True}
