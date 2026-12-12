"""Shared database package.

Deliberately imports nothing heavy: `import database` must never open a
connection or require DATABASE_URL. Import what you need explicitly:

    from database.models import Dog, User
    from database.session import get_db, SessionLocal
"""
__version__ = "0.1.0"
