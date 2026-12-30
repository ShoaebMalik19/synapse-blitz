import { describe, expect, it } from "vitest";
import { expireLeases, promoteReady } from "../../src/server/orchestrator";
import { claimTask } from "../../src/server/runtime";
import { getTask } from "../../src/server/tasks";
import { activeWorkflow, freshDb, markOnline } from "./helpers";

describe("lease expiry", () => {
  it("records which worker, task and attempt lost its lease, and how long ago", async () => {
    const db = freshDb();
    const wf = await activeWorkflow(db);
    markOnline(db, "worker-a", "worker-b");
    promoteReady(wf, db);
    expect(claimTask("worker-a", db)).not.toBeNull();
    const task = getTask(wf, "research", db)!;
    expect(task.status).toBe("CLAIMED");

    expireLeases(wf, db, task.lease_expires_at! + 2_500);

    const ev = db.prepare(`SELECT message FROM workflow_events WHERE workflow_id=? AND type='lease.expired'`).get(wf) as { message: string };
    expect(ev.message).toBe(`Heartbeat lost from worker-a on "${task.title}" (attempt 1); lease expired 2.5s ago`);
    expect(getTask(wf, "research", db)!.status).not.toBe("CLAIMED");
  });

  it("leaves leases that have not expired yet alone", async () => {
    const db = freshDb();
    const wf = await activeWorkflow(db);
    markOnline(db, "worker-a");
    promoteReady(wf, db);
    claimTask("worker-a", db);
    const task = getTask(wf, "research", db)!;
    expireLeases(wf, db, task.lease_expires_at! - 1);
    expect(getTask(wf, "research", db)!.status).toBe("CLAIMED");
    expect(db.prepare(`SELECT COUNT(*) c FROM workflow_events WHERE workflow_id=? AND type='lease.expired'`).get(wf)).toEqual({ c: 0 });
  });
});
