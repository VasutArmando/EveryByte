# database/ – shared models, sessions, migrations, seed

Installable package used by both `backend/` (FastAPI) and the seeder.

```
database/                 <- install this folder (pyproject.toml lives here)
├── pyproject.toml
├── alembic.ini
├── alembic/              <- migrations (env.py reads DATABASE_URL from the root .env)
│   └── versions/
├── database/             <- the importable package:  from database.xxx import ...
│   ├── base.py           <- DeclarativeBase, naming convention, IntPK/Timestamp mixins
│   ├── config.py         <- finds root .env, returns DATABASE_URL
│   ├── session.py        <- engine, SessionLocal, get_db(), session_scope()
│   ├── security.py       <- password hash/verify
│   ├── seed.py           <- idempotent seed
│   └── models/           <- user.py, dog.py, adoption.py, medical.py, content.py
└── tests/
```

Import graph (no cycles): `base` <- `models/*`; `config` <- `session`; `seed` uses models + session.
`import database` itself never touches the DB.

## Setup
Root `.env` (copy `.env.example`):
```
DATABASE_URL=postgresql+psycopg://postgres:PASSWORD@127.0.0.1:5432/adopt
```

From `backend/`:
```
uv pip install -e ../database        # or: pip install -e ../database
```
```python
from database.session import get_db
from database.models import Dog, User, Role, MediaType
```

## Create tables + seed
```
cd database
alembic upgrade head          # create / migrate schema (from scratch or incremental)
python -m database.seed       # safe to run many times
alembic revision --autogenerate -m "describe change"   # after editing models
pytest                        # tests (in-memory SQLite)
```
From another folder: `alembic -c ../database/alembic.ini upgrade head`.

## Notes
- `User.role` is `Role.CLIENT | Role.ADMIN`.
- `Dog.media` -> many `DogMedia` rows, each `MediaType.IMAGE` or `MediaType.GIF`, storing only a URL/path.
  Helpers: `dog.images`, `dog.gifs`, `dog.primary_image`. One primary row per dog is enforced by a partial unique index.
- Avoid N+1: `select(Dog).options(selectinload(Dog.media))` = 2 queries total, however many dogs.
- Enums are stored as VARCHAR (not native Postgres enums), so adding a value later is a code change, not a migration headache.
- Deleting a `Dog` deletes its media/medical records/story; a dog with adoption history can't be hard-deleted (mark it `ADOPTED`).
