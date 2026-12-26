import { afterEach, describe, expect, it } from "vitest";
import { env, explorerAddress, explorerTx, setEnvForTests } from "../../src/server/env";

const KEY = `0x${"ab".repeat(32)}`;
const ADDR = "0x6cCC8A2fB675ecf7b4324e334773b95843818787";

afterEach(() => setEnvForTests({}));

describe("env parsing", () => {
  it("turns empty addresses and keys into undefined", () => {
    setEnvForTests({ MONAD_ESCROW_ADDRESS: "", OPERATOR_PRIVATE_KEY: "", X402_PAY_TO: "" });
    expect(env().MONAD_ESCROW_ADDRESS).toBeUndefined();
    expect(env().OPERATOR_PRIVATE_KEY).toBeUndefined();
    expect(env().X402_PAY_TO).toBeUndefined();
  });

  it("keeps well-formed addresses and private keys", () => {
    setEnvForTests({ MONAD_ESCROW_ADDRESS: ADDR, WORKER_A_PRIVATE_KEY: KEY });
    expect(env().MONAD_ESCROW_ADDRESS).toBe(ADDR);
    expect(env().WORKER_A_PRIVATE_KEY).toBe(KEY);
  });

  it.each([
    ["MONAD_ESCROW_ADDRESS", "0x1234"],
    ["X402_PAY_TO", ADDR.slice(2)],
    ["OPERATOR_PRIVATE_KEY", KEY.slice(0, -2)],
    ["WORKER_B_PRIVATE_KEY", `0x${"zz".repeat(32)}`],
  ])("rejects a malformed %s", (name, value) => {
    expect(() => setEnvForTests({ [name]: value })).toThrow();
  });

  it("coerces numeric settings from strings", () => {
    setEnvForTests({ POLICY_MAX_X402_USDC: "0.25", MONAD_CHAIN_ID: "10143", LEASE_MS: "5000" });
    expect(env().POLICY_MAX_X402_USDC).toBe(0.25);
    expect(env().MONAD_CHAIN_ID).toBe(10143);
    expect(env().LEASE_MS).toBe(5000);
  });

  it("rejects non-integer lease and chain values", () => {
    expect(() => setEnvForTests({ LEASE_MS: "1.5" })).toThrow();
    expect(() => setEnvForTests({ MONAD_CHAIN_ID: "abc" })).toThrow();
  });

  it("accepts only known reasoning effort levels", () => {
    setEnvForTests({ LLM_REASONING_EFFORT: "" });
    expect(env().LLM_REASONING_EFFORT).toBeUndefined();
    setEnvForTests({ LLM_REASONING_EFFORT: "high" });
    expect(env().LLM_REASONING_EFFORT).toBe("high");
    expect(() => setEnvForTests({ LLM_REASONING_EFFORT: "max" })).toThrow();
  });

  it("requires URLs where URLs are expected", () => {
    expect(() => setEnvForTests({ MONAD_RPC_URL: "not a url" })).toThrow();
  });
});

describe("explorer links", () => {
  it("builds transaction and address links from the explorer URL", () => {
    setEnvForTests({ MONAD_TESTNET_EXPLORER_URL: "https://explorer.example" });
    expect(explorerTx("0xabc")).toBe("https://explorer.example/tx/0xabc");
    expect(explorerAddress(ADDR)).toBe(`https://explorer.example/address/${ADDR}`);
  });
});
