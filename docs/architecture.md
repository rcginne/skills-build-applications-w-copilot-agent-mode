# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: Keep each capability in its React route component and load data through the shared `getJson` client; show accessible loading, empty, success, and error states.
- Logic tier decision: Keep Express route handlers thin and place validation and capability behavior in TypeScript service functions; return deliberate 4xx responses for invalid or missing resources.
- Data tier decision: Persist entities with required Mongoose schema validation and ObjectId references; retain the idempotent upsert-based demo seed.
- Activity tracking approach: Validate IDs, type, and positive minutes before querying; require existing user and team records, store minutes as points, and assign the occurrence timestamp on the server.
- Team management approach: Require a non-empty name, preserve the submitted name and mascot, validate member references, and maintain user/team membership links.
- Leaderboard approach: Sum persisted activity points per team, sort highest total first, and assign each result a 1-based rank.
- Workout suggestions approach: Find the user by email, prefer workouts matching their fitness goal or recent activity focus, include a reason for the recommendation, and return 404 for an unknown user.

## Test plan

Run these checks after implementation. A failure identifies a regression in the corresponding tier or contract:

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend` — model validation, references, or idempotent seed behavior is incorrect.
- API command: `npm run test:api --prefix octofit-tracker/backend` — an endpoint's validation, response shape, or business behavior violates its API contract.
- Frontend command: `npm test --prefix octofit-tracker/frontend` — a capability does not request or render its API data, or its loading, empty, or error state is inaccessible or missing.
- Backend build command: `npm run build --prefix octofit-tracker/backend` — backend TypeScript has a type-checking error.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend` — frontend TypeScript or production bundling fails.

## Final verification

Before merging, run `node .github/scripts/grade-step.mjs step5-final`. It checks the architecture, data, API, and presentation contracts, runs their tests, and builds both tiers.
