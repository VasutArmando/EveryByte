# backend/ – FastAPI API

```
app/
├── main.py              app, CORS, router registration
├── core/config.py       settings (SECRET_KEY, token lifetime, CORS) from the root .env
├── core/security.py     password hashing, JWT, get_current_user / get_current_admin
├── schemas/auth.py      RegisterRequest, LoginRequest, UserResponse, AuthResponse
├── services/auth_service.py   DB queries + auth logic
└── routes/auth.py       /auth/register, /auth/login, /auth/me (thin)
tests/
```

## Run
```
cd backend
uv venv
.venv\Scripts\Activate.ps1
uv pip install -e ../database -e ".[dev]"
uvicorn app.main:app --reload        # http://127.0.0.1:8000/docs
pytest
```
Root `.env` needs `DATABASE_URL` and `SECRET_KEY` (see `.env.example`).

## Protecting other routes
```python
from app.core.security import get_current_user, get_current_admin

@router.post("/dogs")
def add_dog(..., admin: User = Depends(get_current_admin)): ...   # 401 no token, 403 client
```
