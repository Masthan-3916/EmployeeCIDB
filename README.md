# Employee Management

A React employee directory with a FastAPI backend, a MySQL-compatible TiDB Cloud database, and a local SQLite fallback.

## Run locally

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --reload
```

Open http://127.0.0.1:8000. Without a database configuration, the app uses a local SQLite database. API documentation is available at http://127.0.0.1:8000/docs.

The compiled frontend is included in the repository. After changing React source in `frontend/`, run `npm ci` and `npm run build` to update `static/app.js` before deploying.

## Connect TiDB Cloud

1. Open your TiDB Cloud cluster and select **Connect**. The SQL editor URL is not a database connection address.
2. Copy `.env.example` to `.env` and replace `USERNAME`, `PASSWORD`, `HOST`, and `test` with your connection details and database name. URL-encode special characters in the username and password.
3. Keep `DB_SSL=true` and set `DB_SSL_CA` if your system CA certificate bundle is at a different location. Restart the server after changing the configuration.

The application creates the `employees` table at startup. The database user needs permission to create and modify that table. Existing SQLite records are not automatically migrated to TiDB.

This application does not include authentication. Restrict access to trusted users before deploying it or storing sensitive employee data.

## Deploy to Render or Vercel

Deploy the same GitHub repository to either platform; the app serves both its frontend and API. Do not commit `.env` or put credentials in the repository.

1. Import the repository as a **Web Service** on Render or a **FastAPI** project on Vercel.
2. Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` in the platform's environment settings. Alternatively, set `DATABASE_URL` to the MySQL connection URL. Set `DB_SSL=true`; use `DB_SSL_CA` only if a different CA bundle is needed on the deployment platform.
3. Configure the TiDB Cloud IP access list to allow connections from the deployed service. A local IP allowlist entry does not grant access to Render or Vercel. Check your platform's outbound IP options before changing the allowlist.
4. On Render, use `pip install -r requirements.txt` as the build command and `uvicorn main:app --host 0.0.0.0 --port $PORT` as the start command. Vercel detects `main.py` and `requirements.txt` automatically.

SQLite is intended only for local development; configure TiDB in every deployed environment. Without authentication, a public deployment exposes employee details and allows anyone to modify directory records.