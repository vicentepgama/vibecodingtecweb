from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base
from .routers import auth, tournaments, players, tables, timer, websocket

# Create all tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Poker Tournament API", version="1.0.0", redirect_slashes=False)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(tournaments.router)
app.include_router(players.router)
app.include_router(tables.router)
app.include_router(timer.router)
app.include_router(websocket.router)


@app.get("/health")
def health():
    return {"status": "ok"}
