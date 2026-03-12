import random
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from .. import models
from ..database import get_db
from ..auth import get_current_organizer
from ..ws_manager import manager

router = APIRouter(prefix="/api/tables", tags=["tables"])


def table_to_dict(table: models.PokerTable) -> dict:
    return {
        "id": table.id,
        "tournament_id": table.tournament_id,
        "table_number": table.table_number,
        "max_seats": table.max_seats,
        "is_final_table": table.is_final_table,
        "is_active": table.is_active,
        "players": [
            {
                "id": p.id,
                "name": p.name,
                "seat_number": p.seat_number,
                "status": p.status.value,
                "buy_ins_count": p.buy_ins_count,
                "rebuys_count": p.rebuys_count,
            }
            for p in sorted(table.players, key=lambda x: (x.seat_number or 0))
            if p.status == models.PlayerStatus.ACTIVE
        ],
    }


@router.get("/{tournament_id}", response_model=List[dict])
def list_tables(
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
    tables = db.query(models.PokerTable).filter(
        models.PokerTable.tournament_id == tournament_id,
        models.PokerTable.is_active == True,
    ).order_by(models.PokerTable.table_number).all()
    return [table_to_dict(tbl) for tbl in tables]


@router.get("/public/{tournament_code}", response_model=List[dict])
def list_tables_public(tournament_code: str, db: Session = Depends(get_db)):
    t = db.query(models.Tournament).filter(models.Tournament.code == tournament_code.upper()).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    tables = db.query(models.PokerTable).filter(
        models.PokerTable.tournament_id == t.id,
        models.PokerTable.is_active == True,
    ).order_by(models.PokerTable.table_number).all()
    return [table_to_dict(tbl) for tbl in tables]


@router.post("/{tournament_id}/generate")
async def generate_tables(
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

    active_players = db.query(models.Player).filter(
        models.Player.tournament_id == tournament_id,
        models.Player.status == models.PlayerStatus.ACTIVE,
    ).all()

    if not active_players:
        raise HTTPException(status_code=400, detail="No active players to seat")

    # Delete existing tables (non-final)
    db.query(models.PokerTable).filter(
        models.PokerTable.tournament_id == tournament_id,
        models.PokerTable.is_final_table == False,
    ).delete()
    db.flush()

    # Shuffle players randomly
    players_copy = list(active_players)
    random.shuffle(players_copy)

    max_seats = t.max_seats_per_table
    num_tables = max(1, (len(players_copy) + max_seats - 1) // max_seats)

    tables = []
    for i in range(num_tables):
        tbl = models.PokerTable(
            tournament_id=tournament_id,
            table_number=i + 1,
            max_seats=max_seats,
            is_final_table=False,
            is_active=True,
        )
        db.add(tbl)
        tables.append(tbl)
    db.flush()

    for idx, player in enumerate(players_copy):
        table_idx = idx % num_tables
        seat_in_table = (idx // num_tables) + 1
        player.table_id = tables[table_idx].id
        player.seat_number = seat_in_table

    db.commit()
    for tbl in tables:
        db.refresh(tbl)

    result = [table_to_dict(tbl) for tbl in tables]
    await manager.broadcast(t.code, {"type": "tables_updated", "tables": result})
    return result
