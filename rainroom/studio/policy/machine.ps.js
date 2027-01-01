// SudoLoco rainroom studio: fixed policy program run by PsychoScript.
// The only real action this policy can ever unlock is the fixed guest command
// below. Nothing in this program executes a command, invokes a host function,
// reads a clock, or accepts a guest-supplied command string. It only allows the
// shell after an explicit request has entered "pending" and was approved.

const COMMAND = "sudo loco toggle --forward true";
const PHASES = ["idle", "pending", "approved", "denied", "expired"];

let phase = "idle";

function transition(action) {
  if (action === "reset") return "idle";
  if (action === "request") return "pending";
  if (action === "allow") return phase === "pending" ? "approved" : phase;
  if (action === "deny") return phase === "pending" ? "denied" : phase;
  if (action === "expire") return phase === "pending" ? "expired" : phase;
  throw new RangeError("unknown action: " + action);
}

function step(action) {
  phase = transition(action);
  return phase;
}

function current() {
  return phase;
}

function canShell() {
  return phase === "approved" ? 1 : 0;
}

function command() {
  return COMMAND;
}

function phaseNames() {
  return PHASES.join(",");
}
