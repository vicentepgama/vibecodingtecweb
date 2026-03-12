from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from typing import List
from .. import models, schemas
from ..database import get_db
from ..auth import get_current_organizer
from ..ws_manager import manager

router = APIRouter(prefix="/api/players", tags=["players"])


def get_tournament_for_organizer(tournament_id: int, db: Session, organizer: models.Organizer):
    t = db.query(models.Tournament).filter(
        models.Tournament.id == tournament_id,
        models.Tournament.organizer_id == organizer.id,
    ).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    return t


def player_to_dict(p: models.Player) -> dict:
    return {
        "id": p.id,
        "tournament_id": p.tournament_id,
        "name": p.name,
        "buy_ins_count": p.buy_ins_count,
        "rebuys_count": p.rebuys_count,
        "status": p.status.value,
        "table_id": p.table_id,
        "seat_number": p.seat_number,
        "final_position": p.final_position,
        "eliminated_at": p.eliminated_at.isoformat() if p.eliminated_at else None,
    }


@router.get("/{tournament_id}", response_model=List[dict])
def list_players(
    tournament_id: int,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    get_tournament_for_organizer(tournament_id, db, organizer)
    players = db.query(models.Player).filter(models.Player.tournament_id == tournament_id).all()
    return [player_to_dict(p) for p in players]


@router.post("/{tournament_id}", response_model=dict)
async def add_player(
    tournament_id: int,
    data: schemas.PlayerCreate,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    t = get_tournament_for_organizer(tournament_id, db, organizer)
    player = models.Player(tournament_id=tournament_id, name=data.name)
    db.add(player)
    db.commit()
    db.refresh(player)
    await manager.broadcast(t.code, {
        "type": "player_added",
        "player": player_to_dict(player),
        "total_prize_pool": t.total_prize_pool,
        "active_players_count": t.active_players_count,
    })
    return player_to_dict(player)


@router.post("/{tournament_id}/join")
async def player_join_by_code(
    tournament_id: int,
    data: schemas.PlayerCreate,
    db: Session = Depends(get_db),
):
    """Called by players who access via tournament code."""
    t = db.query(models.Tournament).filter(models.Tournament.id == tournament_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    if t.status == models.TournamentStatus.FINISHED:
        raise HTTPException(status_code=400, detail="Tournament finished")
    player = models.Player(tournament_id=tournament_id, name=data.name)
    db.add(player)
    db.commit()
    db.refresh(player)
    await manager.broadcast(t.code, {
        "type": "player_added",
        "player": player_to_dict(player),
        "total_prize_pool": t.total_prize_pool,
        "active_players_count": t.active_players_count,
    })
    return {"player": player_to_dict(player)}


@router.post("/{tournament_id}/{player_id}/eliminate")
async def eliminate_player(
    tournament_id: int,
    player_id: int,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    t = get_tournament_for_organizer(tournament_id, db, organizer)
    player = db.query(models.Player).filter(
        models.Player.id == player_id,
        models.Player.tournament_id == tournament_id,
    ).first()
    if not player:
        raise HTTPException(status_code=404, detail="Player not found")
    if player.status == models.PlayerStatus.ELIMINATED:
        raise HTTPException(status_code=400, detail="Player already eliminated")

    active_count = t.active_players_count
    player.status = models.PlayerStatus.ELIMINATED
    player.eliminated_at = datetime.utcnow()
    player.final_position = active_count  # position at time of elimination
    player.table_id = None
    player.seat_number = None
    db.commit()
    db.refresh(player)

    # Check if final table should be created
    remaining = db.query(models.Player).filter(
        models.Player.tournament_id == tournament_id,
        models.Player.status == models.PlayerStatus.ACTIVE,
    ).count()

    final_table_triggered = False
    if remaining <= t.players_for_final_table:
        # Check if final table already exists
        existing_final = db.query(models.PokerTable).filter(
            models.PokerTable.tournament_id == tournament_id,
            models.PokerTable.is_final_table == True,
        ).first()
        if not existing_final:
            final_table_triggered = True
            # Deactivate all tables and create final table
            db.query(models.PokerTable).filter(
                models.PokerTable.tournament_id == tournament_id
            ).update({"is_active": False})
            final_table = models.PokerTable(
                tournament_id=tournament_id,
                table_number=99,
                max_seats=t.players_for_final_table,
                is_final_table=True,
                is_active=True,
            )
            db.add(final_table)
            db.flush()
            active_players = db.query(models.Player).filter(
                models.Player.tournament_id == tournament_id,
                models.Player.status == models.PlayerStatus.ACTIVE,
            ).all()
            for idx, ap in enumerate(active_players, start=1):
                ap.table_id = final_table.id
                ap.seat_number = idx
            db.commit()

    await manager.broadcast(t.code, {
        "type": "player_eliminated",
        "player": player_to_dict(player),
        "active_players_count": remaining,
        "total_prize_pool": t.total_prize_pool,
        "final_table_triggered": final_table_triggered,
    })
    return {"player": player_to_dict(player), "final_table_triggered": final_table_triggered}


@router.post("/{tournament_id}/{player_id}/rebuy")
async def add_rebuy(
    tournament_id: int,
    player_id: int,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    t = get_tournament_for_organizer(tournament_id, db, organizer)
    player = db.query(models.Player).filter(
        models.Player.id == player_id,
        models.Player.tournament_id == tournament_id,
    ).first()
    if not player:
        raise HTTPException(status_code=404, detail="Player not found")

    player.rebuys_count += 1
    db.commit()
    db.refresh(player)
    db.refresh(t)

    await manager.broadcast(t.code, {
        "type": "rebuy_added",
        "player": player_to_dict(player),
        "total_prize_pool": t.total_prize_pool,
    })
    return player_to_dict(player)


@router.delete("/{tournament_id}/{player_id}")
async def remove_player(
    tournament_id: int,
    player_id: int,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    t = get_tournament_for_organizer(tournament_id, db, organizer)
    player = db.query(models.Player).filter(
        models.Player.id == player_id,
        models.Player.tournament_id == tournament_id,
    ).first()
    if not player:
        raise HTTPException(status_code=404, detail="Player not found")
    db.delete(player)
    db.commit()
    await manager.broadcast(t.code, {"type": "player_removed", "player_id": player_id})
    return {"ok": True}
