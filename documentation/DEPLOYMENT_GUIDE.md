# Deployment Guide — ABYSS-SCAN (SIH26064)

## Production Architecture
- **Frontend:** Netlify (`frontend/`, `npm run build` -> `frontend/dist`, `netlify.toml` configured with SPA fallback and `VITE_API_BASE_URL` pointing to backend URL).
- **Backend:** Render Web Service (`render.yaml` + `Dockerfile` running `uvicorn backend.api.main:app`).
- **Database:** Neon PostgreSQL (`DATABASE_URL` injected into backend service).

## Environment Variables
- `DATABASE_URL`: PostgreSQL connection string (Neon)
- `ABYSS_JWT_SECRET`: Strong random JWT signing secret
- `CORS_ORIGINS`: Comma-separated allowed frontend origin(s)
- `VITE_API_BASE_URL`: Public HTTPS URL of the FastAPI backend
