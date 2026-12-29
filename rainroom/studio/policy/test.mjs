// Tests for the compiled SudoLoco policy wasm module.
// Run: node test.mjs (after node build.mjs)

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const bytes = readFileSync(join(here, "target", "policy.wasm"));
const machineSource = readFileSync(join(here, "machine.ps.js"), "utf8");
const generated = readFileSync(join(here, "src", "policy_table.blood"), "utf8");

const PHASES = ["idle", "pending", "approved", "denied", "expired"];
const ACTIONS = ["reset", "request", "allow", "deny", "expire"];
const FIXED_COMMAND = "sudo loco toggle --forward true";
const REACH = {
  idle: [],
  pending: ["request"],
  approved: ["request", "allow"],
  denied: ["request", "deny"],
  expired: ["request", "expire"],
};
const TABLE = [
  [0, 1, 0, 0, 0],
  [0, 1, 2, 3, 4],
  [0, 1, 2, 2, 2],
  [0, 1, 3, 3, 3],
  [0, 1, 4, 4, 4],
];
const CAN_SHELL = [0, 0, 1, 0, 0];

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log("ok " + passed + " - " + name);
  } catch (error) {
    console.error("FAIL - " + name);
    throw error;
  }
}

function compile() {
  assert.equal(WebAssembly.validate(bytes), true);
  const module = new WebAssembly.Module(bytes);
  assert.deepEqual(WebAssembly.Module.imports(module), [], "policy must have zero imports");
  return module;
}

function instantiate() {
  const module = compile();
  const instance = new WebAssembly.Instance(module, {});
  let state = 0;
  return {phase:()=>state,step:action=>state=instance.exports.step(state,action),can_shell:()=>instance.exports.can_shell(state)};
}

function reach(exp, phaseIndex) {
  assert.equal(exp.step(0), 0);
  for (const action of REACH[PHASES[phaseIndex]]) {
    exp.step(ACTIONS.indexOf(action));
  }
  assert.equal(exp.phase(), phaseIndex, "reached " + PHASES[phaseIndex]);
  assert.equal(exp.can_shell(), CAN_SHELL[phaseIndex]);
}

test("module is wasm32 with zero imports and numeric exports", () => {
  assert.deepEqual([...bytes.subarray(0, 4)], [0x00, 0x61, 0x73, 0x6d]);
  const module = compile();
  const exports = Object.fromEntries(
    WebAssembly.Module.exports(module).map((entry) => [entry.name, entry.kind]),
  );

  assert.equal(exports.step, "function");
  assert.equal(exports.can_shell, "function");
  assert.equal(typeof instantiate().phase(), "number");
  assert.equal(typeof instantiate().step(0), "number");
  assert.equal(typeof instantiate().can_shell(), "number");
});

test("starts idle and locks allow until a pending request exists", () => {
  const exp = instantiate();
  assert.equal(exp.phase(), 0);
  assert.equal(exp.can_shell(), 0);
  assert.equal(exp.step(2), 0, "allow from idle must not approve");
  assert.equal(exp.can_shell(), 0);
  assert.equal(exp.step(3), 0);
  assert.equal(exp.step(4), 0);
  assert.equal(exp.phase(), 0);
  assert.equal(exp.step(1), 1);
  assert.equal(exp.phase(), 1);
  assert.equal(exp.can_shell(), 0, "pending must not open a shell");
  assert.equal(exp.step(2), 2);
  assert.equal(exp.phase(), 2);
  assert.equal(exp.can_shell(), 1, "approved opens the shell");
});

test("exhaustive 5x5 transition table and shell capability", () => {
  for (let phase = 0; phase < 5; phase += 1) {
    for (let action = 0; action < 5; action += 1) {
      const exp = instantiate();
      reach(exp, phase);
      const next = exp.step(action);
      assert.equal(next, TABLE[phase][action], PHASES[phase] + " + " + ACTIONS[action]);
      assert.equal(exp.phase(), next);
      assert.equal(exp.can_shell(), CAN_SHELL[next]);
    }
  }
});

test("stale, repeated and unknown actions stay closed", () => {
  const denied = instantiate();
  reach(denied, 3);
  assert.equal(denied.step(2), 3);
  assert.equal(denied.step(4), 3);
  assert.equal(denied.can_shell(), 0);

  const expired = instantiate();
  reach(expired, 4);
  assert.equal(expired.step(2), 4);
  assert.equal(expired.step(3), 4);
  assert.equal(expired.can_shell(), 0);

  const approved = instantiate();
  reach(approved, 2);
  assert.equal(approved.step(3), 2);
  assert.equal(approved.step(4), 2);
  assert.equal(approved.can_shell(), 1);
  assert.equal(approved.step(1), 1, "a new request closes the old approval");
  assert.equal(approved.can_shell(), 0);
  assert.equal(approved.step(2), 2);
  assert.equal(approved.can_shell(), 1);

  for (const bogus of [5, 99, 0xffffffff]) {
    assert.equal(approved.phase(), 2);
    assert.equal(approved.step(bogus), 2);
    assert.equal(approved.phase(), 2);
    assert.equal(approved.can_shell(), 1);
  }
  assert.equal(approved.step(0), 0);
  assert.equal(approved.can_shell(), 0);
});

test("instances do not share policy state", () => {
  const a = instantiate();
  const b = instantiate();
  assert.equal(a.step(1), 1);
  assert.equal(a.step(2), 2);
  assert.equal(a.can_shell(), 1);
  assert.equal(b.phase(), 0);
  assert.equal(b.can_shell(), 0);
  assert.equal(b.step(2), 0);
});

test("fixed guest command and PsychoScript-derived table match", () => {
  assert.ok(machineSource.includes('const COMMAND = "sudo loco toggle --forward true";'));
  assert.ok(machineSource.includes("return phase === \"approved\" ? 1 : 0;"));
  assert.ok(!machineSource.includes("systemctl"));
  assert.ok(!/\bimport\b|require\(/.test(machineSource));
  const sha = createHash("sha256").update(machineSource).digest("hex");
  assert.ok(generated.includes('pub const FIXED_COMMAND: str = "' + FIXED_COMMAND + '"'));
  assert.ok(generated.includes('pub const PSYCHOSCRIPT_SOURCE_SHA256: str = "' + sha + '"'));
  assert.ok(generated.includes("0, 1, 0, 0, 0,"));
  assert.ok(generated.includes("pub const CAN_SHELL: [u32; 5] = [0, 0, 1, 0, 0]"));
});

console.log("passed " + passed + " policy wasm tests");
