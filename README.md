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
| GET | `/api/health` | Server and database status. Returns `503` if the database is not connected |
| GET | `/api/incidents` | List. Accepts `status`, `severity`, `search`, `page`, `limit` |
| POST | `/api/incidents` | Create |
| GET | `/api/incidents/stats` | Summary figures |
| GET | `/api/incidents/:id` | Get one, with its timeline |
| PATCH | `/api/incidents/:id` | Edit details |
| DELETE | `/api/incidents/:id` | Delete |
| POST | `/api/incidents/:id/status` | Change status |
| POST | `/api/incidents/:id/notes` | Add a note |

Errors have the form `{ "error": { "message", "details": [{ "field", "message" }] } }`. The API uses `400` for invalid input, `404` for a missing incident and `409` for a status change that is not allowed.

## Demo

Reporting an incident, investigating it, adding a note and resolving it:

![Recording of an incident going from reported to resolved](docs/demo.gif)

## Screenshots

| Incident detail | Validation | Mobile |
| --- | --- | --- |
| ![Resolved incident with its timeline](docs/screenshots/incident-detail.png) | ![Form showing validation errors](docs/screenshots/validation.png) | ![Incident list on a phone](docs/screenshots/mobile.png) |

## Testing

```bash
npm test
```

- **25 API tests** run against a real in-memory MongoDB. They cover validation, filters, pagination, the status workflow, simultaneous changes, notes, deletion, statistics, the health check and security headers.
- **23 UI tests** cover filtering, the headline, choosing a severity, searching, paging, editing, connection errors and retry, field errors, resolving an incident, adding notes, deleting and time formatting.
- The main workflow was also run in Chrome, from reporting to deletion, including a 375px mobile layout.

One bug found in the browser run: changing a filter within 300ms of typing a search lost the filter, because the delayed search used old URL parameters. It is fixed and has a regression test.

## Known limitations

- There are no user accounts. Anyone who can reach the app can edit or delete incidents, and note authors are typed by hand. It should not be exposed to the internet as it is.
- If two people edit the same field at once, the last save wins. Only status changes are protected.
- Clocks tick, but incident data does not update live. Reload to see other people's changes.
- Search scans titles, services and assignees without a text index, which would become slow with a very large number of incidents.
- Time to resolve is measured from the first report, so for a reopened incident it includes the time it was previously resolved.

## Code0 usage experience

I used Code0 for three small tasks, after the main app was already built. One went well, one needed fixing and one did not get finished.

### 1. Health check that also looks at the database

- **What I asked Code0 to do:** `/api/health` was always saying ok, even if MongoDB was down. I asked it to check the database connection also, and add tests for both cases.
- **How it helped:** It changed the route in `server/src/app.js` and wrote two tests, one with the database connected and one with it disconnected.
- **What I verified myself:** I opened `/api/health` in the running app and saw it say connected. The API tests were also run, and all 25 passed.
- **Final outcome:** It worked and I kept it. Now it gives `503` when the database is not connected. It went in with the [first commit](https://github.com/santhoshi02/fixlog/commit/aac9ca5), together with the rest of the project.

### 2. Tests for adding a note and deleting an incident

- **What I asked Code0 to do:** These two things had no UI tests, so I asked it to add them. For delete I wanted both cases, when the user confirms and when they cancel.
- **How it helped:** It gave me a first draft with three tests, so the structure was there to start from.
- **What I verified myself:** I did not commit the draft directly, I got it checked first. All three tests were failing. The fake API was sending back only the note and not the full incident, the confirm popup was mocked in a wrong way, and one check could never fail.
- **Final outcome:** My Code0 tokens were over by then, so I used Claude Code to fix the tests. After that each feature was broken on purpose to see if its test fails, and it did. All 23 UI tests pass now ([commit](https://github.com/santhoshi02/fixlog/commit/af686ec)).

### 3. Clearer message when a form has errors (not finished)

- **What I asked Code0 to do:** The forms only say "Validation failed" on top. I asked it to change this to "Please fix the highlighted fields" in all three forms.
- **How it helped:** Not much this time. I thought it was done, but no change had reached the project files, and then my tokens got over.
- **What I verified myself:** The project was checked after the prompt, and the forms still had the old message.
- **Final outcome:** Not added. The errors beside each field still work, so the form is usable. What I learned is to check the actual files and not just trust that the tool is done.

### Other AI tools

I used Claude Code for a big part of this project. It generated the first version, and after that it did the bug fixes, the redesign and most of the tests. It also corrected the Code0 tests above and helped me write this README.
