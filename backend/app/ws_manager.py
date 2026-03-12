from fastapi import WebSocket
from typing import Dict, List
import json
import asyncio


class ConnectionManager:
    def __init__(self):
        # tournament_code -> list of websockets
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, tournament_code: str):
        await websocket.accept()
        if tournament_code not in self.active_connections:
            self.active_connections[tournament_code] = []
        self.active_connections[tournament_code].append(websocket)

    def disconnect(self, websocket: WebSocket, tournament_code: str):
        if tournament_code in self.active_connections:
            try:
                self.active_connections[tournament_code].remove(websocket)
            except ValueError:
                pass

    async def broadcast(self, tournament_code: str, message: dict):
        if tournament_code not in self.active_connections:
            return
        dead = []
        for ws in self.active_connections[tournament_code]:
            try:
                await ws.send_text(json.dumps(message))
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws, tournament_code)

    def get_connection_count(self, tournament_code: str) -> int:
        return len(self.active_connections.get(tournament_code, []))


manager = ConnectionManager()

# Active timer tasks: tournament_id -> asyncio.Task
timer_tasks: Dict[int, asyncio.Task] = {}


async def run_timer(tournament_id: int, tournament_code: str, get_db_func):
    """Background task that ticks every second and broadcasts timer updates."""
    from .database import SessionLocal
    from .models import Tournament, TournamentStatus
    from datetime import datetime

    while True:
        await asyncio.sleep(1)
        db = SessionLocal()
        try:
            t = db.query(Tournament).filter(Tournament.id == tournament_id).first()
            if not t or not t.is_running:
                break

            t.time_remaining_seconds -= 1

            if t.time_remaining_seconds <= 0:
                # Advance to next level
                next_level = t.current_level + 1
                levels = sorted(t.blind_levels, key=lambda x: x.level_number)
                if next_level <= len(levels):
                    t.current_level = next_level
                    level_obj = next((l for l in levels if l.level_number == next_level), None)
                    t.time_remaining_seconds = (level_obj.duration_minutes * 60) if level_obj else 0
                    db.commit()
                    await manager.broadcast(tournament_code, {
                        "type": "level_change",
                        "level": t.current_level,
                        "time_remaining_seconds": t.time_remaining_seconds,
                    })
                else:
                    t.is_running = False
                    t.time_remaining_seconds = 0
                    db.commit()
                    break
            else:
                db.commit()

            await manager.broadcast(tournament_code, {
                "type": "timer_tick",
                "time_remaining_seconds": t.time_remaining_seconds,
                "current_level": t.current_level,
                "is_running": t.is_running,
            })
        except Exception:
            break
        finally:
            db.close()
