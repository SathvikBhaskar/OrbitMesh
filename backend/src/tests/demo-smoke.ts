import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { app } from "../app";
import { env } from "../config/env";
import { db, pool } from "../db/client";
import { missionTasks, reservations, satellites, schedulerRuns, users } from "../db/schema";
import { CandidateService } from "../modules/scheduler/candidate-service";
import { DEMO_REFERENCE_ISO } from "../db/seed";

async function main() {
  const database = new URL(process.env.DATABASE_URL ?? "");
  if (!["127.0.0.1", "localhost"].includes(database.hostname) ||
      database.pathname !== "/orbitmesh_verify" || env.nodeEnv !== "development" || !env.demoMode) {
    throw new Error("The smoke check requires a disposable local orbitmesh_verify database in development demo mode");
  }

  const slot = new CandidateService().findEarliestFeasibleInterval(
    new Date(0), new Date(10_000), 12, new Date(60_000),
    [{ allocatedStart: new Date(20_000), allocatedEnd: new Date(30_000) }],
  );
  assert.equal(slot.status, "FAILED");

  const password = "local-demo-smoke-test-password";
  const [admin] = await db.insert(users).values({
    email: "orbitmesh-demo-smoke@example.invalid",
    passwordHash: await bcrypt.hash(password, 4),
    role: "ADMIN",
  }).returning();
  assert.ok(admin);

  const agent = request.agent(app);
  await agent.get("/health").expect(200);
  await agent.get("/api/health").expect(200).expect(res => assert.equal(res.body.database, "CONNECTED"));
  await agent.post("/api/execution/telemetry").send({}).expect(401);
  await agent.post("/api/adapter/telemetry").send({}).expect(401);

  const op = jwt.sign({ sub: admin.id, role: "OPERATOR" }, env.jwtSecret);
  await agent.post("/api/scheduler/meta/reset").set("Authorization", `Bearer ${op}`).send({}).expect(403);

  const login = await agent.post("/api/auth/login").send({ email: admin.email, password }).expect(200);
  const token = login.body.accessToken;
  assert.equal(typeof token, "string");
  const auth = `Bearer ${token}`;

  const seed = await agent.post("/api/scheduler/meta/reset").set("Authorization", auth).send({}).expect(200);
  assert.equal(seed.body.tasks, 50);
  assert.equal(seed.body.contactWindows, 40);

  const run = await agent.post("/api/scheduler/meta/run").set("Authorization", auth).send({}).expect(200);
  assert.equal(run.body.scheduled + run.body.unscheduled, 50);
  const traces = await db.select().from(schedulerRuns);
  assert.equal(traces.length, 1);
  assert.equal(traces[0]?.referenceTime.toISOString(), new Date(DEMO_REFERENCE_ISO).toISOString());
  const rows = await db.select().from(reservations);
  assert.equal(rows.length, run.body.scheduled);
  assert.ok(rows.length > 0);

  const [satellite] = await db.select().from(satellites).limit(1);
  assert.ok(satellite);
  const base = { satelliteId: satellite.id, name: "Smoke check task", priority: 3, durationSeconds: 60, deadline: "2026-01-02T00:00:00Z" };
  await agent.post("/api/mission-tasks").set("Authorization", auth).send({ ...base, targetBytes: 123.5 }).expect(400);
  const created = await agent.post("/api/mission-tasks").set("Authorization", auth).send({ ...base, targetBytes: 4096 }).expect(201);
  assert.equal(created.body.targetBytes, 4096);
  assert.equal(created.body.remainingBytes, 4096);
  const patched = await agent.patch(`/api/mission-tasks/${created.body.id}`).set("Authorization", auth)
    .send({ requiredFrequencyBand: "X_BAND", minDataRateMbps: 42 }).expect(200);
  assert.equal(patched.body.requiredFrequencyBand, "X_BAND");
  assert.equal(patched.body.minDataRateMbps, 42);

  await agent.post("/api/auth/refresh").expect(200);
  assert.equal((await db.select().from(missionTasks)).length, 51);
  console.log(`Verified schema, readiness, login/refresh, access boundaries, deterministic demo, and task edits. Demo: ${run.body.scheduled} scheduled, ${run.body.unscheduled} unscheduled.`);
}

main().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => pool.end());
