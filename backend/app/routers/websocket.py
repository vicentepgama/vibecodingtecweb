from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from sqlalchemy.orm import Session
from .. import models
from ..database import get_db, SessionLocal
from ..ws_manager import manager
from ..routers.tournaments import serialize_tournament

router = APIRouter(tags=["websocket"])


@router.websocket("/ws/{tournament_code}")
async def websocket_endpoint(websocket: WebSocket, tournament_code: str):
    db = SessionLocal()
    try:
        t = db.query(models.Tournament).filter(
            models.Tournament.code == tournament_code.upper()
        ).first()
        if not t:
            await websocket.close(code=4004)
            return

        await manager.connect(websocket, tournament_code.upper())

        # Send initial full state on connect
        tables = db.query(models.PokerTable).filter(
            models.PokerTable.tournament_id == t.id,
            models.PokerTable.is_active == True,
        ).all()

        from ..routers.tables import table_to_dict
        from ..routers.players import player_to_dict

        players = db.query(models.Player).filter(
            models.Player.tournament_id == t.id
        ).all()

        await websocket.send_json({
            "type": "initial_state",
            "tournament": serialize_tournament(t),
            "tables": [table_to_dict(tbl) for tbl in tables],
            "players": [player_to_dict(p) for p in players],
        })

        try:
            while True:
                # Keep connection alive, handle ping
                data = await websocket.receive_text()
                if data == "ping":
                    await websocket.send_text("pong")
        except WebSocketDisconnect:
            manager.disconnect(websocket, tournament_code.upper())
    finally:
        db.close()
