from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Enum, Text
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
from .database import Base


class TournamentStatus(str, enum.Enum):
    PENDING = "pending"
    ACTIVE = "active"
    PAUSED = "paused"
    FINISHED = "finished"


class PlayerStatus(str, enum.Enum):
    ACTIVE = "active"
    ELIMINATED = "eliminated"


class Organizer(Base):
    __tablename__ = "organizers"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    hashed_password = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    tournaments = relationship("Tournament", back_populates="organizer")


class Tournament(Base):
    __tablename__ = "tournaments"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    code = Column(String(8), unique=True, index=True, nullable=False)
    organizer_id = Column(Integer, ForeignKey("organizers.id"), nullable=False)
    buy_in = Column(Float, nullable=False)
    rebuy_amount = Column(Float, nullable=False, default=0)
    max_seats_per_table = Column(Integer, nullable=False, default=9)
    players_for_final_table = Column(Integer, nullable=False, default=9)
    status = Column(Enum(TournamentStatus), default=TournamentStatus.PENDING)
    created_at = Column(DateTime, default=datetime.utcnow)
    # Timer state stored in DB for persistence
    current_level = Column(Integer, default=1)
    time_remaining_seconds = Column(Integer, default=0)
    is_running = Column(Boolean, default=False)
    last_tick = Column(DateTime, nullable=True)

    organizer = relationship("Organizer", back_populates="tournaments")
    players = relationship("Player", back_populates="tournament", cascade="all, delete-orphan")
    tables = relationship("PokerTable", back_populates="tournament", cascade="all, delete-orphan")
    blind_levels = relationship("BlindLevel", back_populates="tournament", cascade="all, delete-orphan", order_by="BlindLevel.level_number")
    prize_positions = relationship("PrizePosition", back_populates="tournament", cascade="all, delete-orphan", order_by="PrizePosition.position")

    @property
    def total_prize_pool(self):
        total = 0.0
        for p in self.players:
            total += (p.buy_ins_count * self.buy_in) + (p.rebuys_count * self.rebuy_amount)
        return total

    @property
    def active_players_count(self):
        return sum(1 for p in self.players if p.status == PlayerStatus.ACTIVE)


class Player(Base):
    __tablename__ = "players"
    id = Column(Integer, primary_key=True, index=True)
    tournament_id = Column(Integer, ForeignKey("tournaments.id"), nullable=False)
    name = Column(String, nullable=False)
    buy_ins_count = Column(Integer, default=1)
    rebuys_count = Column(Integer, default=0)
    status = Column(Enum(PlayerStatus), default=PlayerStatus.ACTIVE)
    table_id = Column(Integer, ForeignKey("poker_tables.id"), nullable=True)
    seat_number = Column(Integer, nullable=True)
    eliminated_at = Column(DateTime, nullable=True)
    final_position = Column(Integer, nullable=True)
    joined_at = Column(DateTime, default=datetime.utcnow)

    tournament = relationship("Tournament", back_populates="players")
    table = relationship("PokerTable", back_populates="players")


class PokerTable(Base):
    __tablename__ = "poker_tables"
    id = Column(Integer, primary_key=True, index=True)
    tournament_id = Column(Integer, ForeignKey("tournaments.id"), nullable=False)
    table_number = Column(Integer, nullable=False)
    max_seats = Column(Integer, nullable=False, default=9)
    is_final_table = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)

    tournament = relationship("Tournament", back_populates="tables")
    players = relationship("Player", back_populates="table")


class BlindLevel(Base):
    __tablename__ = "blind_levels"
    id = Column(Integer, primary_key=True, index=True)
    tournament_id = Column(Integer, ForeignKey("tournaments.id"), nullable=False)
    level_number = Column(Integer, nullable=False)
    small_blind = Column(Integer, nullable=False)
    big_blind = Column(Integer, nullable=False)
    ante = Column(Integer, default=0)
    duration_minutes = Column(Integer, nullable=False, default=20)
    is_break = Column(Boolean, default=False)

    tournament = relationship("Tournament", back_populates="blind_levels")


class PrizePosition(Base):
    __tablename__ = "prize_positions"
    id = Column(Integer, primary_key=True, index=True)
    tournament_id = Column(Integer, ForeignKey("tournaments.id"), nullable=False)
    position = Column(Integer, nullable=False)
    percentage = Column(Float, nullable=False)

    tournament = relationship("Tournament", back_populates="prize_positions")
