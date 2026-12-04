# OrbitMesh

**A research prototype that compares scheduling policies for satellite contact windows.**
OrbitMesh models when a satellite can talk to a ground station, allocates those
windows to tasks, and shows the reservations and scheduling decisions in a React
dashboard. The default setup runs a synthetic workload on your own machine.

![OrbitMesh reservation timeline showing contact windows and scheduled reservations](backend/scratch/timeline_verified.png)

*Reservation timeline from a committed demo capture.*

## What to look at

| Area | Implementation |
| --- | --- |
| Policy selection | [Workload analyzer](backend/src/modules/meta-scheduler/workload-analyzer.ts) and [selector](backend/src/modules/meta-scheduler/policy-selector.ts) |
| Reservation logic | [Candidate windows and interval checks](backend/src/modules/scheduler/candidate-service.ts) |
| Dashboard | [Reservation timeline](frontend/src/components/GanttTimeline.tsx) and [orbital map](frontend/src/components/orbital-map/) |
| Evaluation | [Archived holdout data](research/orbitmesh-phase5-final-validation.zip) and [analysis script](backend/src/modules/scheduler-lab/analyze-final.ts) |
| Verification | [Checks and limits](docs/verification.md) |

The selector uses **Priority** when deadlines are tight or when high-priority work
makes up a substantial share of an overloaded workload. Otherwise it selects
**first come, first served (FCFS)**. Hybrid Slack is a benchmark baseline, not a
choice the Meta-Scheduler makes. This is a deterministic heuristic, not a claim that
either policy is optimal across all workloads.

```mermaid
flowchart LR
  D["React dashboard"] --> A["Express API"]
  A --> W["Workload features"]
  W --> P{"Policy selector"}
  P --> F["FCFS"]
  P --> Q["Priority"]
  F --> R["PostgreSQL reservations"]
  Q --> R
  R --> D
```

## Run the local demo

Requires Docker with Compose. The backend runs migrations at startup; it no
longer seeds or resets data on each restart.

```sh
git clone https://github.com/SathvikBhaskar/OrbitMesh.git
cd OrbitMesh
cp .env.example .env
```

Set a URL-safe local PostgreSQL password in `.env`, then run:

```sh
docker compose up -d --build
docker compose exec backend npm run admin:create
```

Open **http://localhost**, sign in with the local account you just created,
and select **Reset Demo**, then **Run Meta-Scheduler**. Reset Demo deliberately
clears existing scheduling data in the demo database and recreates the synthetic
fixture of 50 tasks and 40 contact windows. It requires an admin account and an
explicit development demo configuration. The demo uses a fixed scheduling time
so a run does not change just because it happened on a different day.

The dashboard uses a same-origin `/api` proxy. The local service exposes a
[liveness check](http://localhost:3000/health) and a separate
[database readiness check](http://localhost:3000/api/health). For a non-Docker
development checkout, run the API on port 3000 and use the Vite dev server;
`ORBITMESH_BACKEND_URL` overrides Vite's proxy target.

## Recalculate the archived experiment

The archive contains 540 workloads evaluated under four policies (2,160 rows).
The saved rows produce **68.1% scheduled**, **73.0% priority-weighted success**,
and **54.1% exact agreement** with the retrospective best-policy set. The
reported 14,118 seconds is the mean of the per-workload p95 wait values, not
a pooled p95. Each workload has the same input fingerprint across its four
policy evaluations; that comparison is not a fresh independent rerun.

With Node.js 24 installed, from the repository root:

```sh
npm ci --prefix backend
mkdir -p backend/results
unzip -p research/orbitmesh-phase5-final-validation.zip validation-campaign.csv > backend/results/validation-campaign.csv
cd backend
node --import tsx src/modules/scheduler-lab/analyze-final.ts results/validation-campaign.csv
```

This recalculates the summary from the committed CSV; it does not regenerate
the 2,160 scheduler runs. See [the verification record](docs/verification.md)
for scope and test coverage.

**Status:** Local research and demonstration software. No operational ground-station
deployment or external integration certification is claimed. [MIT license](LICENSE).
