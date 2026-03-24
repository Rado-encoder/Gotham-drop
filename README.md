# GOTHAM DROP

GOTHAM DROP is a local-first personnel operations prototype for HRM and payroll workflows. Users can submit freeform text, run an AI-assisted review flow, receive a concise summary and structured extraction, and get a deterministic policy decision with a clear reason. The system stores audit-ready records, exposes an admin view, and can send sanitized notifications to Slack.

## Highlights

- Local-first AI path powered by Ollama
- End-to-end flow from ingest to persistence
- Deterministic governance decisions layered on top of model extraction
- Excel-based reference data import for companies and employees
- User console for submission, review, and confirmation
- Admin console for usage, spend estimates, audit logs, and blocked events
- Optional external integration through Slack webhooks
- Docker Compose setup for a clean local review path

## Features

- Paste or upload text requests from the user interface
- Extract personnel and payroll intent into structured JSON
- Produce a concise summary for each run
- Apply policy and budget controls before and after the AI step
- Match extracted entities against imported workbook data
- Store processing runs, extraction results, governance events, integration events, and feedback examples
- Require explicit confirmation before applying allowed changes
- Record sanitized Slack delivery attempts without leaking sensitive data
- Reuse retained project context through imported company names, prior runs, and operator feedback

## Tech Stack

- Frontend: React, TypeScript, Vite, Tailwind CSS
- Backend: Node.js, TypeScript, Express, Zod, Mongoose
- Database: MongoDB
- Local LLM runtime: Ollama
- Orchestration: Docker Compose
- Testing: Vitest, Supertest

## Architecture Overview

The core runtime path is:

`ingest -> transform -> ai_call -> post_process -> store -> notify`

At a high level:

- `frontend/` contains the user and admin interfaces
- `backend/` contains the API, orchestration, governance, AI integration, import pipeline, and persistence logic
- `data/seed/` contains the workbook and sample requests used for local review
- `docker-compose.yml` starts the full local stack

The final policy decision is always made by deterministic backend rules, not by the model alone.

## Project Structure

```text
.
├── backend/
├── frontend/
├── data/
│   └── seed/
│       ├── dummy_companies_employees.xlsx
│       └── sample_inputs/
├── bootstrap.sh
├── docker-compose.yml
└── .env.example
```

## Prerequisites

Before you start, make sure you have:

- Docker with Docker Compose available
- `curl` installed for local readiness checks

## Quick Start

The fastest way to start the project from a clean machine is:

```bash
./bootstrap.sh
```

The bootstrap script will:

- check Docker and Docker Compose availability
- create `.env` from `.env.example` if needed
- build and start all services
- wait for the Ollama runtime
- pull the configured Ollama model
- import the Excel workbook into MongoDB
- print the frontend, admin, and backend URLs

## Manual Installation

If you prefer to run the steps manually:

1. Create your local environment file.

```bash
cp .env.example .env
```

2. Build and start the stack.

```bash
docker compose up -d --build
```

3. Pull the local Ollama model.

```bash
docker compose exec ollama ollama pull llama3.2:3b
```

4. Import the workbook.

```bash
docker compose run --rm --no-deps backend npm run import:excel
```

5. Open the application.

- User UI: `http://localhost:5173`
- Admin UI: `http://localhost:5173/admin`
- Backend health: `http://localhost:4000/api/health`

## Configuration

The main runtime configuration lives in `.env`. Important settings include:

- `VITE_API_BASE_URL`
- `FRONTEND_ORIGIN`
- `CORS_ORIGIN`
- `MONGODB_URI`
- `OLLAMA_BASE_URL`
- `OLLAMA_MODEL`
- `OLLAMA_TIMEOUT_MS`
- `SLACK_WEBHOOK_URL`
- `MAX_INPUT_CHARS`
- `MAX_INPUT_TOKENS`
- `MAX_DAILY_REQUESTS_DEFAULT`

Use `.env.example` as the baseline for local development.

## Sample Users

The workbook import seeds demo users for local testing:

- `u-analyst-1`
- `u-analyst-2`
- `u-admin-1`

User actions are associated through the `x-user-id` header. The admin workspace uses the seeded demo admin identity in the current local flow.

## Demo Flow

1. Open the user console at `http://localhost:5173`
2. Select `u-analyst-1`
3. Paste a request or upload a `.txt` file
4. Submit the request
5. Review:
   - summary
   - structured extraction
   - policy decision
   - decision reason
   - matched entities
   - workflow state
6. Open the admin console at `http://localhost:5173/admin`
7. Review usage, estimated spend, audit entries, and blocked events

Sample requests are available in `data/seed/sample_inputs/`.

## Workbook Import

The repository includes `data/seed/dummy_companies_employees.xlsx` as the default reference workbook.

The import pipeline validates:

- required sheets
- required columns
- duplicate company IDs and employee IDs
- employee references to valid company IDs
- emails
- dates
- numeric values
- empty-sheet scenarios

You can rerun the import safely whenever you need to refresh local reference data.

## Governance and Security

The system includes practical governance controls across policy, budget, and auditability.

Implemented controls include:

- input size limits
- token estimate limits
- per-user daily usage limits
- secret and credential-like content blocking
- request-type validation
- approval thresholds for salary increases and bonuses
- entity-match requirements
- safe blocking on AI runtime failures
- sanitized logging and response surfaces
- outbound restrictions on Slack webhooks and Ollama targets

Sensitive data handling practices include:

- redacted logging
- no raw input in normal logs
- sanitized integration payloads
- environment-based secret configuration
- no credentials hardcoded in the repository

## AI Design

The primary evaluation path is fully local and runs through Ollama.

The AI layer does more than send a static prompt. Before extraction, the backend augments the prompt with retained project context built from:

- imported company names from the workbook
- stored operator feedback examples
- recent prior runs

This keeps the solution locally runnable while still showing how it can become more useful over time.

## Admin Capabilities

The admin workspace provides:

- usage by user
- estimated resource usage and spend by user
- audit logs
- blocked events
- run detail inspection

This supports both reviewer visibility and operator-style debugging.

## External Integration

The project includes an optional Slack webhook integration.

When configured, the backend sends a sanitized notification containing:

- run ID
- user label
- summary
- final decision
- short reason
- timestamp

Slack delivery state is stored separately for auditing and operational visibility.

## API Overview

Main routes used by the app:

- `GET /api/health`
- `GET /api/reference/companies`
- `GET /api/reference/employees`
- `POST /api/runs/process`
- `POST /api/runs/:runId/confirm`
- `GET /api/runs/:runId`
- `GET /api/admin/usage`
- `GET /api/admin/audit`
- `GET /api/admin/blocked`
- `POST /api/feedback`

## Development

### Backend

```bash
cd backend
npm install
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Testing

Backend test coverage includes:

- redaction utilities
- token estimation
- request validation
- Excel import logic
- policy rules
- process endpoint flows with mocked AI behavior

Run backend tests locally:

```bash
cd backend
npm install --include=dev
npm test
```

## Troubleshooting

- If the AI step blocks with an Ollama error, verify the Ollama container is running and the configured model has been pulled.
- If the UI is up but data is missing, rerun the Excel import.
- If the stack fails to start, confirm Docker is running and the configured ports are free.
- If Slack is not needed, leave `SLACK_WEBHOOK_URL` empty.

## Cleanup

Stop the stack:

```bash
docker compose down
```

Remove containers, volumes, and project images:

```bash
docker compose down --volumes --rmi all --remove-orphans
```

## Current Limitations

- Authentication is demo-oriented and based on seeded local identities
- Frontend automated tests are not included yet
- AI extraction quality depends on the local model selected in Ollama
- Admin features are intentionally scoped to the exercise requirements

## License

This repository is intended for technical evaluation and local review.
