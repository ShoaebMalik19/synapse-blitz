import { beforeEach, describe, expect, it } from "vitest";
import { budgetSchema, defaultBudget } from "../../src/server/budget-input";
import { setEnvForTests } from "../../src/server/env";

const CEILINGS = {
  POLICY_MAX_X402_USDC: 0.05,
  POLICY_MAX_PER_CALL_USDC: 0.02,
  POLICY_APPROVAL_THRESHOLD_USDC: 0.015,
  POLICY_MAX_ESCROW_MON: 0.01,
  POLICY_MAX_GAS_MON: 0.05,
};

describe("budget input", () => {
  beforeEach(() => setEnvForTests(CEILINGS));

  it("defaults to the server ceilings", () => {
    expect(defaultBudget()).toEqual({
      x402Usdc: 0.05,
      perCallUsdc: 0.02,
      approvalThresholdUsdc: 0.015,
      escrowMon: 0.01,
      gasMon: 0.05,
    });
  });

  it("accepts the default budget", () => {
    expect(budgetSchema().safeParse(defaultBudget()).success).toBe(true);
  });

  it("accepts a budget lowered below every ceiling", () => {
    const r = budgetSchema().safeParse({ x402Usdc: 0.01, perCallUsdc: 0.005, approvalThresholdUsdc: 0, escrowMon: 0.001, gasMon: 0 });
    expect(r.success).toBe(true);
  });

  it.each([
    ["x402Usdc", 0.06],
    ["perCallUsdc", 0.03],
    ["approvalThresholdUsdc", 0.02],
    ["escrowMon", 0.02],
    ["gasMon", 0.06],
  ] as const)("rejects %s above its server ceiling", (field, value) => {
    const r = budgetSchema().safeParse({ ...defaultBudget(), [field]: value });
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.path[0] === field && /server ceiling/.test(i.message))).toBe(true);
  });

  it("rejects negative amounts", () => {
    const r = budgetSchema().safeParse({ ...defaultBudget(), gasMon: -0.01 });
    expect(r.success).toBe(false);
  });

  it("rejects a zero escrow", () => {
    const r = budgetSchema().safeParse({ ...defaultBudget(), escrowMon: 0 });
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.path[0] === "escrowMon")).toBe(true);
  });

  it("rejects a per-call cap larger than the total x402 budget", () => {
    const r = budgetSchema().safeParse({ ...defaultBudget(), x402Usdc: 0.01, perCallUsdc: 0.02 });
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.path[0] === "perCallUsdc" && /per-call cap/.test(i.message))).toBe(true);
  });

  it("follows lowered server ceilings", () => {
    setEnvForTests({ ...CEILINGS, POLICY_MAX_X402_USDC: 0.01, POLICY_MAX_PER_CALL_USDC: 0.01 });
    expect(budgetSchema().safeParse(defaultBudget()).success).toBe(true);
    expect(budgetSchema().safeParse({ ...defaultBudget(), x402Usdc: 0.02 }).success).toBe(false);
  });
});
