# News of Tech — Backend (`backend/`)

FastAPI service powering ingestion, verification, personalization, and editorial APIs.

## Local Setup

```bash
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Tests

```bash
pytest
```

## Database Migrations & Ingestion

```bash
python -m app.db.migrate
python -m app.ingestion.run
```
