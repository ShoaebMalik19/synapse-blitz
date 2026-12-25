import { describe, expect, it } from "vitest";
import type { DB } from "../../src/server/db";
import type { PlannedTask } from "../../src/server/planner";
import { eligibility, getTask, getTasks, insertPlanTasks, latestCheckpoint, type TaskRow } from "../../src/server/tasks";
import { freshDb } from "./helpers";

const WF = "wf_tasks_test";

function planned(taskId: string, overrides: Partial<Omit<PlannedTask, "status">> = {}): PlannedTask {
  return {
    taskId,
    title: `Task ${taskId}`,
    description: `Do ${taskId}`,
    dependencies: [],
    capability: "research",
    eligibleWorkers: ["worker-a"],
    backupWorkers: ["worker-b"],
    estimatedCost: { usdc: 0.01, mon: 0.002 },
    maxCost: { usdc: 0.02, mon: 0.004 },
    retryLimit: 2,
    timeoutMs: 90_000,
    verificationCriteria: ["≥3 sources"],
    status: "CREATED",
    ...overrides,
  };
}

function addCheckpoint(db: DB, id: string, seq: number, createdAt: number, taskId = "research") {
  db.prepare(
    `INSERT INTO task_checkpoints (id, workflow_id, task_id, attempt_id, worker_id, seq, schema_version, completed_steps_json,
       state_json, artifact_ids_json, payment_op_ids_json, state_hash, created_at)
     VALUES (?,?,?,'att_1','worker-a',?,1,'[]','{}','[]','[]','h',?)`,
  ).run(id, WF, taskId, seq, createdAt);
}

describe("plan tasks", () => {
  it("stores planned tasks as CREATED, in plan order, with JSON fields encoded", () => {
    const db = freshDb();
    insertPlanTasks(WF, [planned("research"), planned("analysis", { capability: "analysis", dependencies: ["research"], backupWorkers: [] })], db);
    const rows = getTasks(WF, db);
    expect(rows.map((r) => r.task_id)).toEqual(["research", "analysis"]);
    expect(rows.every((r) => r.status === "CREATED" && r.attempts === 0)).toBe(true);
    const analysis = getTask(WF, "analysis", db)!;
    expect(JSON.parse(analysis.dependencies_json)).toEqual(["research"]);
    expect(JSON.parse(analysis.max_cost_json)).toEqual({ usdc: 0.02, mon: 0.004 });
    expect(JSON.parse(analysis.verification_json)).toEqual(["≥3 sources"]);
    expect(eligibility(analysis)).toEqual({ primary: ["worker-a"], backup: [] });
  });

  it("returns nothing for unknown workflows or tasks", () => {
    const db = freshDb();
    expect(getTasks("wf_missing", db)).toEqual([]);
    expect(getTask("wf_missing", "research", db)).toBeUndefined();
  });

  it("reads legacy eligibility stored as a plain list as primary workers", () => {
    const row = { eligible_workers_json: '["worker-a","worker-b"]' } as TaskRow;
    expect(eligibility(row)).toEqual({ primary: ["worker-a", "worker-b"], backup: [] });
  });
});

describe("latestCheckpoint", () => {
  it("is undefined before any checkpoint exists", () => {
    expect(latestCheckpoint(WF, "research", freshDb())).toBeUndefined();
  });

  it("picks the newest checkpoint, using seq to break ties", () => {
    const db = freshDb();
    addCheckpoint(db, "cp1", 1, 1000);
    addCheckpoint(db, "cp3", 3, 2000);
    addCheckpoint(db, "cp2", 2, 2000);
    addCheckpoint(db, "other", 9, 9000, "analysis");
    expect(latestCheckpoint(WF, "research", db)?.id).toBe("cp3");
    expect(latestCheckpoint(WF, "analysis", db)?.id).toBe("other");
  });
});
