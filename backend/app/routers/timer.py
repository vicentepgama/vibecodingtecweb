import asyncio
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import models, schemas
from ..database import get_db
from ..auth import get_current_organizer
from ..ws_manager import manager, timer_tasks, run_timer

router = APIRouter(prefix="/api/timer", tags=["timer"])


@router.post("/{tournament_id}/control")
async def timer_control(
    tournament_id: int,
    action: schemas.TimerAction,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    t = db.query(models.Tournament).filter(
        models.Tournament.id == tournament_id,
        models.Tournament.organizer_id == organizer.id,
    ).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")

    if action.action == "start":
        if not t.is_running:
            t.is_running = True
            db.commit()
            # Start background timer task
            if tournament_id not in timer_tasks or timer_tasks[tournament_id].done():
                task = asyncio.create_task(run_timer(tournament_id, t.code, None))
                timer_tasks[tournament_id] = task
        await manager.broadcast(t.code, {
            "type": "timer_control",
            "is_running": True,
            "current_level": t.current_level,
            "time_remaining_seconds": t.time_remaining_seconds,
        })

    elif action.action == "pause":
        t.is_running = False
        db.commit()
        if tournament_id in timer_tasks:
            timer_tasks[tournament_id].cancel()
        await manager.broadcast(t.code, {
            "type": "timer_control",
            "is_running": False,
            "current_level": t.current_level,
            "time_remaining_seconds": t.time_remaining_seconds,
        })

    elif action.action == "next_level":
        levels = sorted(t.blind_levels, key=lambda x: x.level_number)
        next_lvl = t.current_level + 1
        lvl_obj = next((l for l in levels if l.level_number == next_lvl), None)
        if lvl_obj:
            t.current_level = next_lvl
            t.time_remaining_seconds = lvl_obj.duration_minutes * 60
            db.commit()
            await manager.broadcast(t.code, {
                "type": "level_change",
                "current_level": t.current_level,
                "time_remaining_seconds": t.time_remaining_seconds,
                "is_running": t.is_running,
            })

    elif action.action == "prev_level":
        levels = sorted(t.blind_levels, key=lambda x: x.level_number)
        prev_lvl = max(1, t.current_level - 1)
        lvl_obj = next((l for l in levels if l.level_number == prev_lvl), None)
        if lvl_obj:
            t.current_level = prev_lvl
            t.time_remaining_seconds = lvl_obj.duration_minutes * 60
            db.commit()
            await manager.broadcast(t.code, {
                "type": "level_change",
                "current_level": t.current_level,
                "time_remaining_seconds": t.time_remaining_seconds,
                "is_running": t.is_running,
            })

    elif action.action == "set_level" and action.level is not None:
        levels = sorted(t.blind_levels, key=lambda x: x.level_number)
        lvl_obj = next((l for l in levels if l.level_number == action.level), None)
        if lvl_obj:
            t.current_level = action.level
            t.time_remaining_seconds = lvl_obj.duration_minutes * 60
            db.commit()
            await manager.broadcast(t.code, {
                "type": "level_change",
                "current_level": t.current_level,
                "time_remaining_seconds": t.time_remaining_seconds,
                "is_running": t.is_running,
            })

    db.refresh(t)
    return {
        "current_level": t.current_level,
        "time_remaining_seconds": t.time_remaining_seconds,
        "is_running": t.is_running,
    }
