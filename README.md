# FixLog

FixLog is a small incident tracker for engineering teams, built with MongoDB, Express, React and Node.js.

When something breaks, the details often end up scattered across chat messages: who is working on it, what was tried, and what fixed it. FixLog keeps one record per incident, from the first report to the root cause.

![Incident list with a red header for an active critical incident](docs/screenshots/incidents.png)

## Features

- Report, edit and delete incidents with a service, severity and assignee.
- Move incidents through a fixed workflow: **open → investigating → resolved**. A resolved incident can be reopened.
- Require a root cause and a fix before an incident can be resolved.
- Keep a timeline of status changes, severity and assignee changes, and notes.
- Search and filter incidents. Filters are stored in the URL, so a view can be shared.
- See what needs attention first: the page header turns red while a critical incident is active, and green when nothing is.
- See how long each active incident has been running, and the average time to fix.
- Follow each incident on a progress track, with the time of every step since the first report.

## Quick start

You need Node.js 20.19 or newer.

```bash
npm install
npm run demo
```

Open http://localhost:5173. Demo mode uses a temporary in-memory MongoDB with sample data, so no database setup is needed. The first run downloads a MongoDB binary. **Demo data is lost when you stop the app.**

### Run with a real database

1. Start MongoDB with `docker compose up -d`, or use a local or Atlas database.
2. Create the settings file with `cp server/.env.example server/.env`, and change `MONGODB_URI` if needed.
3. Optionally run `npm run seed` to add sample data. It does nothing if incidents already exist.
4. Run `npm run dev` and open http://localhost:5173.

To run the production build, use `npm run build` and then `npm start`. Express serves the API and the React app together at http://localhost:4000.

## Technologies

| Part | Used |
| --- | --- |
| Frontend | React 19, React Router, Vite, plain CSS, Archivo font (self-hosted) |
| Backend | Node.js, Express 5, Zod (validation), Helmet (security headers) |
| Database | MongoDB with Mongoose |
| Tests | Vitest, Supertest, mongodb-memory-server, React Testing Library |

## Architecture

```
React page → api/incidents.js → Express route → validate → controller → service → MongoDB
```

```
server/src
  routes/       URLs, and which validation applies to each
  validators/   Zod schemas for request bodies, queries and ids
  controllers/  Translate between HTTP and the services
  services/     Business rules and database queries
  models/       Mongoose schema and allowed status changes
  middleware/   Validation and error handling
client/src
  pages/        One component per screen
  components/   Shared UI: incident header, timeline, status panel, form fields
  api/          All calls to the backend
```

Main design decisions:

- **The timeline is embedded in the incident document.** It is always read with its incident, and one update can change the status and add the entry together.
- **Status has its own endpoint.** `PATCH` rejects `status`, so the workflow rules cannot be bypassed.
- **Status changes are atomic.** The update only matches if the status is still the one that was read. If two people act at once, one succeeds and the other gets a `409`.
- **Validation rules live on the server.** The API returns errors per field and the form shows them beside each input.

### API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/incidents` | List. Accepts `status`, `severity`, `search`, `page`, `limit` |
| POST | `/api/incidents` | Create |
| GET | `/api/incidents/stats` | Summary figures |
| GET | `/api/incidents/:id` | Get one, with its timeline |
| PATCH | `/api/incidents/:id` | Edit details |
| DELETE | `/api/incidents/:id` | Delete |
| POST | `/api/incidents/:id/status` | Change status |
| POST | `/api/incidents/:id/notes` | Add a note |

Errors have the form `{ "error": { "message", "details": [{ "field", "message" }] } }`. The API uses `400` for invalid input, `404` for a missing incident and `409` for a status change that is not allowed.

## Screenshots

| Incident detail | Validation | Mobile |
| --- | --- | --- |
| ![Resolved incident with its timeline](docs/screenshots/incident-detail.png) | ![Form showing validation errors](docs/screenshots/validation.png) | ![Incident list on a phone](docs/screenshots/mobile.png) |

## Testing

```bash
npm test
```

- **23 API tests** run against a real in-memory MongoDB. They cover validation, filters, pagination, the status workflow, simultaneous changes, notes, deletion, statistics and security headers.
- **20 UI tests** cover filtering, the headline, choosing a severity, searching, paging, editing, connection errors and retry, field errors, resolving an incident and time formatting.
- The main workflow was also run in Chrome, from reporting to deletion, including a 375px mobile layout.

One bug found in the browser run: changing a filter within 300ms of typing a search lost the filter, because the delayed search used old URL parameters. It is fixed and has a regression test.

## Known limitations

- There are no user accounts. Anyone who can reach the app can edit or delete incidents, and note authors are typed by hand. It should not be exposed to the internet as it is.
- If two people edit the same field at once, the last save wins. Only status changes are protected.
- Clocks tick, but incident data does not update live. Reload to see other people's changes.
- Search scans titles, services and assignees without a text index, which would become slow with a very large number of incidents.
- Time to resolve is measured from the first report, so for a reopened incident it includes the time it was previously resolved.

## Code0 usage experience

> **TODO before submitting:** replace each entry below with something you actually did in Code0, then delete this note.

### 1. TODO: activity name

- **What I asked Code0 to do:** TODO
- **How it helped:** TODO
- **What I verified myself:** TODO
- **Final outcome:** TODO (link the commit)

### 2. TODO: activity name

- **What I asked Code0 to do:** TODO
- **How it helped:** TODO
- **What I verified myself:** TODO
- **Final outcome:** TODO (link the commit)

### 3. TODO: activity name

- **What I asked Code0 to do:** TODO
- **How it helped:** TODO
- **What I verified myself:** TODO
- **Final outcome:** TODO (link the commit)

### Other AI tools

The initial version of this project was generated with Claude Code.
