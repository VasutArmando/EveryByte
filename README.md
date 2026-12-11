# Project Name

Full-stack web application featuring a Client portal and an Admin dashboard, built with React (Vite), FastAPI, and SQLAlchemy.

## Repository Structure

```text
├── database/    # SQLAlchemy ORM models, migrations, and seed scripts
├── backend/     # FastAPI REST API (Client & Admin routers)
└── frontend/    # React + Vite web application
```

## Environment Variables

`.env.example` is only a template showing the required variable names and format—the application does not read from it directly.

You must create your own `.env` file in the root directory (which is ignored by Git) and fill in your actual endpoints, database connection string, and secrets:

```bash
cp .env.example .env
```

Open `.env` and replace the placeholder values with your real endpoints and credentials before running the project.

## Frontend Architecture & Parallel Workflow

The React + Vite app in `frontend/src/` is organized by feature so the **Client** and **Admin** developers can work simultaneously without merge conflicts:

```text
frontend/src/
├── api/               # Shared Axios client (axios.ts) & API endpoint functions
├── components/        # Reusable UI shared by both Client and Admin
├── context/           # Global state (AuthContext.tsx for user & role)
├── features/
│   ├── client/        # Client-facing pages & components (Client dev works here)
│   └── admin/         # Admin dashboard & CRUD pages (Admin dev works here)
├── layouts/           # ClientLayout.tsx (Navbar) & AdminLayout.tsx (Sidebar)
├── routes/            # Route guards (AdminRoute.tsx protects /admin)
└── types/             # Shared TypeScript interfaces (User, Dog, DogMedia)
```

### Rules for Working in Parallel
* **Stay in your feature folder:** Client work goes in `features/client/` and `layouts/ClientLayout.tsx`; Admin work goes in `features/admin/` and `layouts/AdminLayout.tsx`.
* **Share contracts, not duplicates:** Put API calls in `src/api/`, TypeScript interfaces in `src/types/`, and reusable UI (buttons, modals, media galleries) in `src/components/`.
* **Auth testing:** `AuthContext.tsx` temporarily initializes with a `MOCK_ADMIN` user so `/admin` can be built in parallel before the FastAPI login endpoint is wired up.

## Git Workflow

Never commit directly to `main`. Always create a dedicated branch for each feature or issue.

### 1. Start a New Branch
Before starting a new task, switch to `main`, pull the latest changes, and create a new branch:

```bash
git checkout main
git pull origin main
git checkout -b feat/short-description
```
*(Use prefixes like `feat/`, `fix/`, or `chore/`—e.g., `feat/login-page`, `feat/admin-add-dog`.)*

### 2. Commit Your Work
Stage and commit your changes on your feature branch:

```bash
git add .
git commit -m "Clear description of what you changed"
```

### 3. Rebase onto the Latest `main`
Before pushing, fetch the latest updates from `main` and replay your commits on top of it:

```bash
git fetch origin
git rebase origin/main
```
* If Git reports a merge conflict, fix the conflicting files, then run:
  ```bash
  git add .
  git rebase --continue
  ```

### 4. Push Your Branch & Open a PR
```bash
git push -u origin feat/short-description
```
* **Note:** If you already pushed this branch earlier and then rebased it, use `git push --force-with-lease` instead of a normal push (only on your own feature branch, never on `main`).
* Once pushed, open a **Pull Request** on GitHub to merge your branch into `main`.