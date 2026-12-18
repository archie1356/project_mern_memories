# Memories — Hardened MERN Stack Edition

## 1. Project Name & Description

Memories is a social app for creating and sharing posts about memorable events. This assessment edition starts from the [Adrian Hajdin `project_mern_memories` tutorial repository](https://github.com/adrianhajdin/project_mern_memories). The original CRUD experience has been retained, then incrementally modernized with environment-based configuration, API validation and error handling, searchable and paginated feeds, clearer UI states, and a repeatable API regression suite.

The work was completed for the Frigga Cloud Labs Software Developer Intern take-home assessment. The tutorial is credited as the base project; the improvements described below are the assessment work.

## 2. Features & Functionality

### Base tutorial features

- Create, read, edit, like, and delete memory posts.
- Display posts with images, tags, and like counts.

### Upgrades implemented

- Load server and client URLs from environment variables; provide safe `.env.example` templates.
- Validate required title/message fields, normalize tags, and enforce field, image, and request-body limits.
- Validate MongoDB ObjectIds and return `400` for malformed IDs and `404` for valid IDs without a post.
- Return consistent JSON errors and expose database readiness at `GET /api/health`.
- Add Redux loading/error states, useful empty and no-match states, and form validation that preserves entered fields when a request fails.
- Confirm deletion; display an image fallback, readable creation timestamps, and `"Anonymous"` when the creator is blank.
- Search case-insensitively across title, message, and creator; filter tags; sort by newest, oldest, or most liked.
- Paginate server-side (6 posts per page by default; maximum 50).
- Add a Node built-in `node:test` API suite, runnable against a locally running server.

## 3. Technologies Used

Versions below are those declared in the manifests; caret (`^`) ranges are preserved as declared. The local runtime verified during development was Node.js `24.18.0` and npm `11.16.0`.

| Area | Technologies |
| --- | --- |
| Database / ODM | MongoDB Atlas, Mongoose `^5.9.29` |
| Server | Node.js `24.18.0` runtime, Express `^4.17.1`, `dotenv ^18.0.10`, `body-parser ^1.19.0`, `cors ^2.8.5`, nodemon `^3.1.14` |
| Client | React / React DOM `^16.12.0`, Redux `^4.0.5`, React Redux `^7.1.3`, Redux Thunk `^2.3.0`, Axios `^0.19.2`, Material-UI Core `^4.9.10` and Icons `^4.9.1`, `react-scripts 3.4.1` |
| Testing | Node's built-in `node:test`, `assert`, and `fetch` (no additional test framework) |

## 4. Application Architecture

```text
React UI
  -> Redux actions / Thunk
  -> Axios client (REACT_APP_API_URL)
  -> Express routes (/posts, /api/health)
  -> asyncHandler -> controllers / validation / query + pagination
  -> Mongoose models -> MongoDB Atlas

Errors: route/controller -> centralized Express error handler
        -> { success: false, message, details }
```

### Main folders

```text
.
├── client/
│   └── src/
│       ├── actions/          # Redux Thunks and API request states
│       ├── api/              # Axios API client
│       ├── components/       # Feed, post cards, and form
│       └── reducers/         # Redux post state
└── server/
    ├── controllers/          # Validation, CRUD, search, sort, pagination
    ├── middleware/           # Async wrapper and centralized errors
    ├── models/               # Mongoose post schema
    ├── routes/               # REST endpoints
    └── tests/                # Node built-in API tests
```

### API overview

All post endpoints use the `/posts` base path. `GET /posts` defaults to `page=1`, `limit=6`, and `sort=newest`; `limit` is capped at 50.

| Method and path | Purpose | Successful response |
| --- | --- | --- |
| `GET /api/health` | Server and database readiness | `200` with `{ success: true, data: { server, database } }`; `503` if the database is disconnected |
| `GET /posts?search=&tag=&sort=&page=&limit=` | Search, filter, sort, and paginate | `{ posts, currentPage, totalPages, totalPosts }` |
| `POST /posts` | Create a post | `201` and the created post |
| `GET /posts/:id` | Read one post | `200` and the post |
| `PATCH /posts/:id` | Update a post | `200` and the updated post |
| `PATCH /posts/:id/likePost` | Increment likes | `200` and the updated post |
| `DELETE /posts/:id` | Delete a post | `200` with a success message |

Malformed IDs return `400`; valid-format IDs with no matching post return `404`. Validation and request errors use `{ success: false, message, details }`. `details` may be `null` or contain field-specific information.

## 5. Setup & Installation

### Prerequisites

- Node.js `24.18.0` was used for development; Node.js 18 or newer is needed for the built-in test runner and `fetch`.
- npm.
- A MongoDB Atlas cluster (or a local MongoDB instance) and a database connection URL.

### Install

Clone your submission repository (replace `your-repo-name` with its actual name), then install dependencies separately:

```powershell
git clone https://github.com/archie1356/your-repo-name.git
cd .\your-repo-name
cd .\server
npm.cmd install
cd ..\client
npm.cmd install
```

On Windows PowerShell, use `npm.cmd`; in `cmd.exe`, use `npm`.

Create local environment files from the examples only if they do not already exist. In VS Code, open the project and create/edit these files there:

```powershell
Copy-Item .env.example .env
```

Run that command once from `server\`, and once from `client\`. Do not overwrite an existing `.env`. Set these keys locally; never commit `.env` files:

| File | Key | Value |
| --- | --- | --- |
| `server/.env` | `PORT` | `5000` (or another available local port) |
| `server/.env` | `CONNECTION_URL` | Your private MongoDB connection URL |
| `client/.env` | `REACT_APP_API_URL` | `http://localhost:5000` for the default local server |

The example templates contain placeholders/default local settings only. Keep real credentials out of source control and rotate any credential that has been exposed.

## 6. Run & Test the Application

Start the server and client in separate terminals. The client uses legacy Create React App / Webpack 4; on Node 24, set the temporary OpenSSL compatibility option for the client process.

### PowerShell

Terminal 1 — server:

```powershell
cd .\server
npm.cmd start
```

Terminal 2 — client:

```powershell
cd .\client
$env:NODE_OPTIONS = "--openssl-legacy-provider"
npm.cmd start
```

Open the development URL printed by Create React App (typically `http://localhost:3000`). The server should report its port after connecting to MongoDB.

### `cmd.exe`

Terminal 1 — server:

```bat
cd server
npm start
```

Terminal 2 — client:

```bat
cd client
set NODE_OPTIONS=--openssl-legacy-provider
npm start
```

### API regression tests

Keep the server running with a reachable database, then run in a separate terminal:

```powershell
cd .\server
npm.cmd run test:api
```

In `cmd.exe`, use `npm run test:api`. The suite checks health and pagination, CRUD/like behavior, validation and ID errors, search/filter/sort, and pagination edge cases. It deletes the records it creates. If the suite reports that it cannot reach the API, start the server first; the health preflight also requires a connected database. To use a non-default server URL, set `API_BASE_URL` before running the command.

## 7. Screenshots & Demonstration

No screenshots have been saved in the repository yet, and `docs/screenshots/` is not present. Capture the following before submission, save them under that directory, then add image embeds here:

- Feed with search, filters, and pagination — `docs/screenshots/feed-search-pagination.png` (**capture pending**).
- Form validation and empty state — `docs/screenshots/validation-empty-state.png` (**capture pending**).
- Delete confirmation and API error banner — `docs/screenshots/delete-confirmation-error.png` (**capture pending**).
- Successful `npm run test:api` output — `docs/screenshots/api-test-results.png` (**capture pending**).

These are requested capture filenames, not links to screenshots that currently exist.

<!-- Add these image embeds after the corresponding files have been captured:
![Feed with search, filters, and pagination](docs/screenshots/feed-search-pagination.png)
![Form validation and empty state](docs/screenshots/validation-empty-state.png)
![Delete confirmation and API error banner](docs/screenshots/delete-confirmation-error.png)
![API regression test results](docs/screenshots/api-test-results.png)
-->

## 8. AI Development Experience (Code0)

Code0 in VS Code was used iteratively: first to inspect the existing tutorial architecture and environment setup, then to harden the API, improve the React/Redux flow, run regression checks, and prepare documentation. The existing React 16 / CRA setup and project conventions were retained rather than replaced wholesale. Environment files were kept out of Git, and implementation and test outputs were reviewed instead of treating generated changes as verified automatically. The activity records below distinguish tool assistance from independent checks; final manual confirmation remains the developer's responsibility.

## 9. Specific Code0 Development Tasks

### Task 1 — Audit, environment configuration, and runtime compatibility

- **Context / Goal:** Understand the cloned branch, externalize configuration, repair the server scripts, and check the legacy client on Node 24.
- **How Code0 helped:** Inspected manifests and entry points, updated environment-based configuration and example templates, corrected server scripts, and identified the temporary Webpack/OpenSSL compatibility option.
- **What I independently verified:** Node/npm versions, Git ignore behavior for private environment files, server startup/Atlas connectivity, and the client production build with the compatibility option.
- **Outcome:** The development checks recorded a connected server and a successful client build using `NODE_OPTIONS=--openssl-legacy-provider`. A final personal rerun before submission is still pending.

### Task 2 — Backend validation and error handling

- **Context / Goal:** Make post input, IDs, missing records, request limits, and API errors predictable without breaking the existing `/posts` contract.
- **How Code0 helped:** Added controller validation and normalization, ObjectId checks, async error forwarding, centralized JSON errors, and the health endpoint.
- **What I independently verified:** API health and CRUD behavior, malformed/nonexistent IDs, required fields and tag limits, and oversized image/body handling through the API test suite.
- **Outcome:** The final Phase 4 integration run passed the backend validation and error cases. Repeat the suite against the local Atlas configuration before submission if it has changed.

### Task 3 — Redux/UI states and feed enhancements

- **Context / Goal:** Remove the loading/empty ambiguity and add usable form feedback, safe actions, server-backed search/filter/sort, and pagination.
- **How Code0 helped:** Updated the existing Redux Thunk and Material-UI flow instead of replacing the client architecture; aligned feed requests and UI state with the paginated API response.
- **What I independently verified:** Client production build, API smoke checks for feed queries, and browser behavior for loading, empty/no-match, validation, and pagination states.
- **Outcome:** The recorded build and smoke checks passed. Capture the final UI screenshots and complete a final manual pass before submission.

### Task 4 — Repeatable API regression suite

- **Context / Goal:** Cover the backend lifecycle and edge cases without adding a heavy test dependency.
- **How Code0 helped:** Added `server/tests/api.test.mjs` using Node's built-in `node:test`, a health preflight, and cleanup of test-created records; shortened a regex-search fixture after it exceeded the server's title-length validation.
- **What I independently verified:** Re-ran the suite against the live API, checked the exact test summary, and confirmed the test records were cleaned up.
- **Outcome:** The final recorded run reported **14 tests, 14 passed, 0 failed**; the post-test list was empty. Run `npm run test:api` once more before submission if the API or database has changed.

## Known Limitations

- Images are base64 data stored directly in MongoDB post documents. The API limits image data to 4 MiB and JSON request bodies to 5 MB; a dedicated object-storage service is not configured.
- The application has no user authentication or authorization.
- Mongoose `5.9.29` on Node `24.18.0` emitted a `[DEP0170]` URL deprecation warning during development.
- Legacy Create React App (`react-scripts 3.4.1`) / Webpack 4 required `NODE_OPTIONS=--openssl-legacy-provider` for the Node 24 client build. `[DEP0176]` and outdated Browserslist warnings were also observed.
- The observed `npm audit` reports contained 16 server advisories (3 low, 5 moderate, 5 high, 3 critical) and 254 client advisories (9 low, 152 moderate, 74 high, 19 critical). No `npm audit fix --force` or major toolchain upgrade was run, to avoid destabilizing the legacy stack during the assessment window. Review and plan upgrades separately.
