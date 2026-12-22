import { describe, expect, it } from "vitest";
import { storeArtifact } from "../../src/server/core";
import type { DB } from "../../src/server/db";
import { verifyOutput } from "../../src/server/verify";
import { activeWorkflow, freshDb } from "./helpers";

type Capability = "research" | "analysis" | "synthesis" | string;

async function run(capability: Capability, out: unknown, opts: { deps?: string[]; taskId?: string; setup?: (db: DB, wf: string) => void } = {}) {
  const db = freshDb();
  const wf = await activeWorkflow(db);
  const taskId = opts.taskId ?? capability;
  opts.setup?.(db, wf);
  const art = storeArtifact({ workflowId: wf, kind: "t", mime: "application/json", content: JSON.stringify(out) }, db);
  const report = verifyOutput({ workflow_id: wf, task_id: taskId, capability, dependencies_json: JSON.stringify(opts.deps ?? []) }, out, art.id, db);
  const check = (id: string) => report.checks.find((c) => c.id === id);
  return { report, check, db, wf };
}

const RESEARCH_OK = {
  sources: [
    { id: "s1", url: "https://a.org" },
    { id: "s2", url: "https://b.org" },
    { id: "s3", url: "http://c.org/page" },
  ],
  facts: [
    { id: "F1", sourceId: "s1", claim: "a" },
    { id: "F2", sourceId: "s2", claim: "b" },
    { id: "F3", sourceId: "s3", claim: "c" },
  ],
  dataset: { status: "PAID", paymentId: "pay_1" },
};

const ANALYSIS_OK = {
  knownFactIds: ["F1", "F2", "F3"],
  insights: [{ evidence: ["F1"] }, { evidence: ["F2", "F3"] }, { evidence: ["F3"] }],
  risks: ["vendor lock-in"],
};

function synthesisMarkdown() {
  const body = "Substantive analysis paragraph. ".repeat(60);
  return [
    "# Briefing",
    "## Executive Summary",
    body,
    "## Recommendations",
    body,
    "## Sources",
    "- https://a.org",
    "- https://b.org",
    "- https://c.org",
  ].join("\n");
}

describe("verifyOutput", () => {
  it("passes a complete research output", async () => {
    const { report } = await run("research", RESEARCH_OK);
    expect(report.checks.filter((c) => !c.passed)).toEqual([]);
    expect(report.passed).toBe(true);
  });

  it("does not count sources without a valid http(s) URL", async () => {
    const out = { ...RESEARCH_OK, sources: [...RESEARCH_OK.sources.slice(0, 2), { id: "s3", url: "ftp://c.org" }] };
    const { check } = await run("research", out);
    expect(check("sources")?.passed).toBe(false);
  });

  it("requires a paid dataset to carry its payment id", async () => {
    const { check } = await run("research", { ...RESEARCH_OK, dataset: { status: "PAID" } });
    expect(check("dataset")?.passed).toBe(false);
  });

  it("accepts a blocked dataset purchase only with a reason", async () => {
    expect((await run("research", { ...RESEARCH_OK, dataset: { status: "BLOCKED", reason: "over budget" } })).check("dataset")?.passed).toBe(true);
    expect((await run("research", { ...RESEARCH_OK, dataset: { status: "BLOCKED" } })).check("dataset")?.passed).toBe(false);
    expect((await run("research", { ...RESEARCH_OK, dataset: undefined })).check("dataset")?.detail).toBe("missing");
  });

  it("passes a complete analysis output", async () => {
    const { report } = await run("analysis", ANALYSIS_OK);
    expect(report.passed).toBe(true);
  });

  it("fails analysis insights that cite unknown facts or no facts", async () => {
    const out = { ...ANALYSIS_OK, insights: [{ evidence: ["F1"] }, { evidence: ["F9"] }, { evidence: [] }] };
    const { check } = await run("analysis", out);
    expect(check("evidence")?.passed).toBe(false);
    expect(check("evidence")?.detail).toBe("2 uncited");
  });

  it("fails analysis without a risks section", async () => {
    const { check, report } = await run("analysis", { ...ANALYSIS_OK, risks: [] });
    expect(check("risks")?.passed).toBe(false);
    expect(report.passed).toBe(false);
  });

  it("passes a complete synthesis report", async () => {
    const { report } = await run("synthesis", { markdown: synthesisMarkdown() });
    expect(report.checks.filter((c) => !c.passed)).toEqual([]);
  });

  it("counts duplicate links in a synthesis report once", async () => {
    const md = synthesisMarkdown().replace("https://b.org", "https://a.org").replace("https://c.org", "https://a.org");
    const { check } = await run("synthesis", { markdown: md });
    expect(check("links")?.passed).toBe(false);
    expect(check("links")?.detail).toBe("1 links");
  });

  it("rejects an unknown capability", async () => {
    const { check, report } = await run("translation", {});
    expect(check("capability")?.passed).toBe(false);
    expect(report.passed).toBe(false);
  });

  it("fails when the output artifact is missing", async () => {
    const db = freshDb();
    const wf = await activeWorkflow(db);
    const r = verifyOutput({ workflow_id: wf, task_id: "research", capability: "research", dependencies_json: "[]" }, RESEARCH_OK, "art_missing", db);
    expect(r.checks.find((c) => c.id === "artifact")?.passed).toBe(false);
    expect(r.checks.find((c) => c.id === "hash")?.passed).toBe(false);
  });

  it("fails while the task has unresolved payment operations", async () => {
    const { check } = await run("research", RESEARCH_OK, {
      setup: (db, wf) => {
        const t = Date.now();
        db.prepare(
          `INSERT INTO payment_operations (id, idempotency_key, workflow_id, task_id, kind, provider, resource_url, amount_base, status, created_at, updated_at)
           VALUES ('p1','k1',?, 'research','X402','paid-data','http://localhost:4021/x','1000','SUBMITTED',?,?)`,
        ).run(wf, t, t);
      },
    });
    expect(check("payments")?.passed).toBe(false);
    expect(check("payments")?.detail).toBe("1 unresolved");
  });
});
