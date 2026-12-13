from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.routes import adoption, auth, chat, dogs, events, stats, stories

app = FastAPI(title="Adopt a friend for life – API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(dogs.router)
app.include_router(adoption.requests_router)
app.include_router(adoption.visits_router)
app.include_router(chat.router)
app.include_router(events.router)
app.include_router(stats.router)
app.include_router(stories.router)

# Serves uploaded files, e.g. GET /media/dogs/42/3f9c...e1.jpg
settings.MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
app.mount(settings.MEDIA_URL, StaticFiles(directory=settings.MEDIA_ROOT), name="media")


@app.get("/health", tags=["meta"])
def health() -> dict[str, str]:
    return {"status": "ok"}
