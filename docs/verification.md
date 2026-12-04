# OrbitMesh verification record

This is a source audit and a bounded demonstration check, not a ground-station
certification. The baseline reviewed was Git commit `6060a584`.

| Area | Verified |
| --- | --- |
| Builds | Backend TypeScript build, frontend type check, and frontend production build on Node.js 24. |
| Frontend tests | 14 tests passed for timeline behavior and session refresh. Vite still notes that optional satellite.js Node modules are excluded from the browser bundle. |
| Policy selector | Six checks passed for default behavior, high load, tight deadlines, threshold boundaries, and determinism. |
| Local database smoke | All 11 migrations applied to an isolated PostgreSQL-compatible PGlite database with `btree_gist`. The API smoke covered health/readiness, login/refresh, authorization, demo reset, and non-default task data. |
| Demo scheduling | The synthetic reset produced 50 tasks and 40 windows. The smoke run scheduled 17 tasks and left 33 unscheduled; persisted reservations matched the API count. This small demo is separate from the archived research workloads. |
| Research archive | Recalculated the committed 2,160 CSV rows, checked one row per policy and consistent fingerprints within each of 540 workloads, and reproduced the reported summary. Did not regenerate workloads or rerun the campaign. |

## Repeatable checks

Run `npm ci` separately in `backend/` and `frontend/`. In `backend/`, run
`npm run build` and `npm test`; in `frontend/`, run `npm run typecheck`,
`npm test`, and `npm run build`.

The [GitHub Actions run](https://github.com/SathvikBhaskar/OrbitMesh/actions/runs/47406074657) passed on native PostgreSQL 17. The workflow applies migrations on a fresh PostgreSQL 17
service and runs `npm run test:demo` against the disposable `orbitmesh_verify`
database. The smoke script rejects other databases and non-development demo
settings. It mutates and resets data, so do not point it at anything valuable.

The lockfile-only dependency update reported no findings from `npm audit --omit=dev` in either package at the time of review. That is not a security certification.

## Limits of this review

Docker was unavailable locally. The Dockerfiles and reverse proxy were checked
as configuration, but the Compose containers were not run here. The local
database smoke used PGlite, and the separate CI run verified native PostgreSQL 17. No multi-client race
test was performed. The broader historical test inventory includes
database-mutating and network-dependent scripts that were not run against any
external service. Live orbital feeds, external station providers, and hardware
or production deployments were out of scope.
