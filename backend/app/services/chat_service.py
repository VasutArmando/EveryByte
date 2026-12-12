"""Adoption assistant: builds a small prompt (shelter facts + compact list of available dogs)
and asks Gemini. Everything here is tuned to spend as few tokens as possible.

Only public data goes to Gemini (dog profiles, shelter info). Never send adoption requests or
user details: on Gemini's free tier, prompts may be used by Google to improve its products.
Chats are not stored."""
import re
from functools import lru_cache

from google import genai
from google.genai import types
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from database.models import Dog, DogStatus

MAX_OUTPUT_TOKENS = 300   # hard cap on the answer: the expensive part
MAX_HISTORY = 6           # only the last N messages are sent, whatever the client sends
MAX_DOGS_IN_PROMPT = 40   # ~15 tokens each

SYSTEM_PROMPT = """\
You are the adoption assistant of the "Un prieten pe viață" platform of the Centrul de \
Gestionare Câini Fără Stăpân (CGCFS) Cluj-Napoca, a public dog shelter.
Shelter: Strada Bobâlnei nr. 65, Cluj-Napoca. Phone +0264 415788. Email cgcfs@domeniulpublicnapoca.ro.

How adoption works on this platform: create an account, open a dog's profile and send an \
adoption request; the staff review it. You can book a visit to the shelter for \
your request. Approved dogs are reserved for you until you take them home.

Rules:
- Only help with adopting from this shelter: choosing a dog, the adoption process, visits, \
caring for an adopted dog. Politely decline anything else in one sentence.
- Answer in the user's language (Romanian or English). Be warm and brief: at most 5 short \
sentences or a short list.
- When you suggest dogs, use ONLY dogs from the list below and write their number like #12. \
Suggest at most 3, and say why each fits.
- Never invent facts (opening hours, fees, documents, medical details). If you don't know, \
say so and suggest calling the shelter.
- Ask one question at a time if you need more information (home, yard, children, other pets, \
time alone, activity level)."""

DOG_MENTION = re.compile(r"#(\d+)")


class ChatUnavailable(Exception):
    pass


def _label(value) -> str:
    return value.value.replace("_", " ") if value is not None else "?"


def _dog_line(dog: Dog) -> str:
    sex = "M" if _label(dog.sex) == "male" else "F"
    parts = [
        f"#{dog.id} {dog.name}", dog.breed, sex, _label(dog.size), _label(dog.age_group),
        f"temperament {_label(dog.temperament)}", f"energy {_label(dog.energy_level)}",
        f"home {_label(dog.compatibility)}", f"alone {_label(dog.can_stay_alone)}",
        f"yard {_label(dog.yard_requirement)}",
    ]
    if dog.has_special_medical_needs:
        parts.append("special medical needs")
    if dog.leash_trained:
        parts.append("leash trained")
    return " | ".join(parts)


def dogs_context(db: Session) -> str:
    dogs = db.scalars(
        select(Dog)
        .where(Dog.status == DogStatus.AVAILABLE)
        .order_by(Dog.intake_date.asc().nulls_last(), Dog.id.asc())  # longest waiting first
        .limit(MAX_DOGS_IN_PROMPT)
    ).all()
    if not dogs:
        return "Dogs available right now: none listed."
    return "Dogs available right now:\n" + "\n".join(_dog_line(d) for d in dogs)


@lru_cache(maxsize=1)
def _client(api_key: str) -> genai.Client:
    return genai.Client(api_key=api_key)


def is_configured() -> bool:
    return bool(settings.GEMINI_API_KEY)


def ask(db: Session, messages: list[tuple[str, str]]) -> str:
    """`messages` = [(role, text), ...] with role "user" or "assistant", last one from the user.
    Raises ChatUnavailable if Gemini isn't configured or the call fails."""
    if not is_configured():
        raise ChatUnavailable("Chat is not configured")
    history = messages[-MAX_HISTORY:]
    contents = [
        types.Content(role="model" if role == "assistant" else "user", parts=[types.Part(text=text)])
        for role, text in history
    ]
    config = types.GenerateContentConfig(
        system_instruction=f"{SYSTEM_PROMPT}\n\n{dogs_context(db)}",
        max_output_tokens=MAX_OUTPUT_TOKENS,
        temperature=0.4,
        thinking_config=types.ThinkingConfig(thinking_level=types.ThinkingLevel.MINIMAL),
    )
    try:
        response = _client(settings.GEMINI_API_KEY).models.generate_content(
            model=settings.GEMINI_MODEL, contents=contents, config=config)
    except Exception as exc:  # network errors, invalid key, Google-side quota (429), ...
        raise ChatUnavailable(str(exc)) from exc
    text = (response.text or "").strip()
    if not text:  # blocked by safety filters or cut off before any text
        return "Sorry, I can't answer that. You can call the shelter at +0264 415788."
    return text


def mentioned_dogs(db: Session, reply: str) -> list[Dog]:
    """Dogs the reply mentions as #id, so the frontend can show cards linking to profiles."""
    ids = list(dict.fromkeys(int(m) for m in DOG_MENTION.findall(reply)))[:5]
    if not ids:
        return []
    found = {d.id: d for d in db.scalars(select(Dog).where(Dog.id.in_(ids))).all()}
    return [found[i] for i in ids if i in found]
