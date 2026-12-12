from typing import Literal

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy.orm import Session

from app.core.security import get_optional_user
from app.services import chat_quota, chat_service
from app.services.chat_quota import Quota
from database.models import User
from database.session import get_db

router = APIRouter(prefix="/chat", tags=["chat"])


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(min_length=1, max_length=500)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(
        min_length=1, max_length=20,
        description="The conversation so far, oldest first; the last message must be the "
                    "user's. Only the last 6 are used.")

    model_config = ConfigDict(extra="forbid", json_schema_extra={"example": {"messages": [
        {"role": "user", "text": "I live in a flat and work from home. Which dog would suit me?"}]}})

    @field_validator("messages")
    @classmethod
    def _last_is_user(cls, v: list[ChatMessage]) -> list[ChatMessage]:
        if v[-1].role != "user":
            raise ValueError("the last message must have role 'user'")
        return v


class DogCard(BaseModel):
    id: int
    name: str
    breed: str

    model_config = ConfigDict(from_attributes=True)


class ChatReply(BaseModel):
    reply: str
    dogs: list[DogCard] = Field(description="Dogs mentioned in the reply (#id), for profile links")
    quota: Quota


class ChatError(BaseModel):
    detail: str
    quota: Quota


def _who(request: Request, user: User | None) -> tuple[str, int]:
    """Logged-in users are counted per account (higher limit), others per IP."""
    if user is not None:
        return f"user:{user.id}", chat_quota.USER_DAILY_LIMIT
    host = request.client.host if request.client else "unknown"
    return f"ip:{host}", chat_quota.ANON_DAILY_LIMIT


def _error(status_code: int, detail: str, quota: Quota, headers: dict | None = None) -> JSONResponse:
    return JSONResponse(status_code=status_code, headers=headers,
                        content={"detail": detail, "quota": quota.model_dump(mode="json")})


@router.get("/quota", response_model=Quota, summary="Questions left today (public)")
def get_quota(request: Request, user: User | None = Depends(get_optional_user)) -> Quota:
    """Call when the chat opens to show "N questions left today". Logged-in users (send the
    bearer token) get 20 a day, anonymous visitors 10."""
    return chat_quota.check(*_who(request, user))


@router.post(
    "",
    response_model=ChatReply,
    summary="Ask the adoption assistant (public)",
    responses={
        429: {"model": ChatError, "description": "No questions left (user or site limit)"},
        503: {"model": ChatError, "description": "Assistant unavailable (not configured / AI error)"},
    },
)
def chat(
    payload: ChatRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    """Every response, including 429 and 503, contains `quota`, so the frontend can always
    update the "questions left" counter. A failed AI call doesn't use up a question."""
    key, limit = _who(request, user)
    if not chat_service.is_configured():
        return _error(503, "The assistant isn't set up on this server", chat_quota.check(key, limit))
    try:
        quota = chat_quota.consume(key, limit)
    except chat_quota.QuotaExceeded as exc:
        seconds = max(int((exc.quota.resets_at - chat_quota.now()).total_seconds()), 1)
        detail = ("The assistant is very busy today" if exc.quota.status == "site_limit"
                  else "You've used today's questions")
        return _error(429, detail, exc.quota, headers={"Retry-After": str(seconds)})

    try:
        reply = chat_service.ask(db, [(m.role, m.text) for m in payload.messages])
    except chat_service.ChatUnavailable:
        return _error(503, "The assistant is unavailable right now, please try again soon",
                      chat_quota.refund(key, limit))
    return ChatReply(reply=reply, dogs=chat_service.mentioned_dogs(db, reply), quota=quota)
