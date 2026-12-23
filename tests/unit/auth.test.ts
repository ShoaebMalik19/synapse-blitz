import { afterEach, describe, expect, it, vi } from "vitest";
import { checkAccessToken, issueSession, verifySession } from "../../src/server/auth";
import { setEnvForTests } from "../../src/server/env";

const SECRET = "test-secret-test-secret-test-secret-0123";
const TWELVE_HOURS_MS = 12 * 3600_000;

afterEach(() => {
  vi.useRealTimers();
  setEnvForTests({ SESSION_SECRET: SECRET, OPERATOR_ACCESS_TOKEN: "test-token" });
});

describe("issueSession", () => {
  it("issues a 12-hour session for the given subject", () => {
    const s = issueSession("alice");
    expect(s.maxAge).toBe(TWELVE_HOURS_MS / 1000);
    expect(s.value.split(".")).toHaveLength(3);
    expect(verifySession(s.value)).toEqual({ sub: "alice" });
  });

  it("refuses to sign without a long enough secret", () => {
    setEnvForTests({ SESSION_SECRET: "" });
    expect(() => issueSession()).toThrow(/SESSION_SECRET/);
    setEnvForTests({ SESSION_SECRET: "x".repeat(31) });
    expect(() => issueSession()).toThrow(/SESSION_SECRET/);
    setEnvForTests({ SESSION_SECRET: "x".repeat(32) });
    expect(() => issueSession()).not.toThrow();
  });
});

describe("verifySession", () => {
  it("accepts a session until it expires", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-23T00:00:00Z"));
    const s = issueSession();
    vi.setSystemTime(Date.now() + TWELVE_HOURS_MS - 1);
    expect(verifySession(s.value)).toEqual({ sub: "operator" });
    vi.setSystemTime(Date.now() + 2);
    expect(verifySession(s.value)).toBeNull();
  });

  it("rejects a session signed with another secret", () => {
    const s = issueSession();
    setEnvForTests({ SESSION_SECRET: "another-secret-another-secret-another-1" });
    expect(verifySession(s.value)).toBeNull();
  });

  it.each(["", "a.b", "a.b.c.d", "operator.123.", "...", null, undefined])("rejects malformed value %j", (v) => {
    expect(verifySession(v)).toBeNull();
  });

  it("rejects a subject that contains a dot", () => {
    expect(verifySession(issueSession("evil.admin").value)).toBeNull();
  });
});

describe("checkAccessToken", () => {
  it("matches only the exact configured token", () => {
    expect(checkAccessToken("test-token")).toBe(true);
    expect(checkAccessToken("test-token ")).toBe(false);
    expect(checkAccessToken("TEST-TOKEN")).toBe(false);
    expect(checkAccessToken("")).toBe(false);
  });

  it("denies every token when none is configured", () => {
    setEnvForTests({ OPERATOR_ACCESS_TOKEN: "" });
    expect(checkAccessToken("")).toBe(false);
    expect(checkAccessToken("anything")).toBe(false);
  });
});
