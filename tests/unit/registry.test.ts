import { afterEach, describe, expect, it } from "vitest";
import { openDb } from "../../src/server/db";
import { CAPABILITIES, eligibleWorkersFor, seedWorkers, WORKERS, workerDef } from "../../src/server/registry";

type WorkerRow = {
  id: string;
  name: string;
  capabilities_json: string;
  backup_capabilities_json: string;
  payee_address: string | null;
  cost_json: string;
  timeout_ms: number;
  status: string;
  last_heartbeat: number | null;
};

const PAYEE_A = "0x1111111111111111111111111111111111111111";

afterEach(() => {
  delete process.env.WORKER_A_ADDRESS;
});

describe("worker registry", () => {
  it("looks up known workers and rejects unknown ones", () => {
    expect(workerDef("worker-a").capabilities).toEqual(["research"]);
    expect(() => workerDef("worker-z")).toThrow("unknown worker worker-z");
  });

  it("gives every capability at least one primary worker", () => {
    for (const cap of CAPABILITIES) expect(eligibleWorkersFor(cap).primary.length).toBeGreaterThan(0);
  });

  it("lists research failover only as a backup worker", () => {
    expect(eligibleWorkersFor("research")).toEqual({ primary: ["worker-a"], backup: ["worker-b"] });
    expect(eligibleWorkersFor("synthesis")).toEqual({ primary: ["worker-b"], backup: [] });
  });

  it("seeds every worker as offline with its definition", () => {
    process.env.WORKER_A_ADDRESS = PAYEE_A;
    const db = openDb(":memory:");
    seedWorkers(db);
    const rows = db.prepare(`SELECT * FROM workers ORDER BY id`).all() as WorkerRow[];
    expect(rows.map((r) => r.id)).toEqual(WORKERS.map((w) => w.id).sort());
    const a = rows.find((r) => r.id === "worker-a")!;
    expect(JSON.parse(a.capabilities_json)).toEqual(["research"]);
    expect(JSON.parse(a.cost_json)).toEqual(workerDef("worker-a").cost);
    expect(a.payee_address).toBe(PAYEE_A);
    expect(a.status).toBe("OFFLINE");
    expect(rows.find((r) => r.id === "worker-b")!.payee_address).toBeNull();
  });

  it("re-seeding updates definitions but keeps live status and heartbeat", () => {
    const db = openDb(":memory:");
    seedWorkers(db);
    db.prepare(`UPDATE workers SET status='ONLINE', last_heartbeat=123, name='stale', timeout_ms=1 WHERE id='worker-a'`).run();
    seedWorkers(db);
    const a = db.prepare(`SELECT * FROM workers WHERE id='worker-a'`).get() as WorkerRow;
    expect(a.name).toBe(workerDef("worker-a").name);
    expect(a.timeout_ms).toBe(workerDef("worker-a").timeoutMs);
    expect(a.status).toBe("ONLINE");
    expect(a.last_heartbeat).toBe(123);
    expect((db.prepare(`SELECT COUNT(*) c FROM workers`).get() as { c: number }).c).toBe(WORKERS.length);
  });
});
