from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime
from .models import TournamentStatus, PlayerStatus


# ── Auth ─────────────────────────────────────
class OrganizerCreate(BaseModel):
    email: EmailStr
    name: str
    password: str

class OrganizerLogin(BaseModel):
    email: EmailStr
    password: str

class OrganizerOut(BaseModel):
    id: int
    email: str
    name: str
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    organizer: OrganizerOut


# ── Blind Levels ──────────────────────────────
class BlindLevelCreate(BaseModel):
    level_number: int
    small_blind: int
    big_blind: int
    ante: int = 0
    duration_minutes: int = 20
    is_break: bool = False

class BlindLevelOut(BlindLevelCreate):
    id: int
    tournament_id: int
    class Config:
        from_attributes = True


# ── Prize Positions ───────────────────────────
class PrizePositionCreate(BaseModel):
    position: int
    percentage: float

class PrizePositionOut(PrizePositionCreate):
    id: int
    tournament_id: int
    class Config:
        from_attributes = True


# ── Tournament ────────────────────────────────
class TournamentCreate(BaseModel):
    name: str
    buy_in: float
    rebuy_amount: float = 0
    max_seats_per_table: int = 9
    players_for_final_table: int = 9
    blind_levels: List[BlindLevelCreate]
    prize_positions: List[PrizePositionCreate]

class TournamentOut(BaseModel):
    id: int
    name: str
    code: str
    buy_in: float
    rebuy_amount: float
    max_seats_per_table: int
    players_for_final_table: int
    status: TournamentStatus
    current_level: int
    time_remaining_seconds: int
    is_running: bool
    total_prize_pool: float
    active_players_count: int
    blind_levels: List[BlindLevelOut]
    prize_positions: List[PrizePositionOut]
    created_at: datetime
    class Config:
        from_attributes = True

class TournamentSummary(BaseModel):
    id: int
    name: str
    code: str
    status: TournamentStatus
    total_prize_pool: float
    active_players_count: int
    created_at: datetime
    class Config:
        from_attributes = True


# ── Player ────────────────────────────────────
class PlayerCreate(BaseModel):
    name: str

class PlayerRebuys(BaseModel):
    count: int = 1

class PlayerOut(BaseModel):
    id: int
    tournament_id: int
    name: str
    buy_ins_count: int
    rebuys_count: int
    status: PlayerStatus
    table_id: Optional[int]
    seat_number: Optional[int]
    final_position: Optional[int]
    eliminated_at: Optional[datetime]
    class Config:
        from_attributes = True


# ── Table ─────────────────────────────────────
class TableOut(BaseModel):
    id: int
    tournament_id: int
    table_number: int
    max_seats: int
    is_final_table: bool
    is_active: bool
    players: List[PlayerOut]
    class Config:
        from_attributes = True


# ── Timer Control ─────────────────────────────
class TimerAction(BaseModel):
    action: str  # start | pause | next_level | set_level
    level: Optional[int] = None


# ── Player Join (via code) ────────────────────
class PlayerJoin(BaseModel):
    name: str

class PlayerJoinOut(BaseModel):
    player: PlayerOut
    tournament: TournamentOut
