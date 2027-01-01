# SudoLoco fixed policy (Blood 0.0.25 + PsychoScript)

This new package owns the fixed sudo-forwarding decision policy for the rainroom
studio guest. The real command is exactly:

```sh
sudo loco toggle --forward true
```

The guest can only ever ask for that fixed action. There is no guest-supplied
command parameter anywhere in the policy, so no arbitrary guest command can cross
into the host. A shell is unlocked only after a request enters `pending` and an
explicit `allow`/approval moves it to `approved`.

## What is real here

- **Blood 0.0.25**: `package.blood` pins `toolchain: "0.0.25"`; the state
  machine, table lookup and exported functions are Blood in `src/policy.blood`.
  `src/policy_table.blood` is generated Blood source, not JavaScript.
- **PsychoScript 0.20.0**: `machine.ps.js` is the fixed policy program. At build
  time `build.mjs` runs it in the actual existing vendored VM
  (`../simulation/vendor/psychoscript.js`) with no host globals, drives every
  reachable phase/action pair, and emits the Blood transition and `can_shell`
  tables from the VM's answers. The build also checks the fixed command and
  rejects any table that would approve outside `pending` or open a shell outside
  `approved`.
- **Zero-import wasm**: `blood build --target wasm32-unknown-unknown --emit cdylib`
  produces `target/policy.wasm` via `wasm-ld`. The module has no imports and
  exports pure functions. Each caller supplies its own phase.

## ABI

Phases: `0` idle, `1` pending, `2` approved, `3` denied, `4` expired.
Actions: `0` reset, `1` request, `2` allow, `3` deny, `4` expire.

| export | signature | behavior |
| --- | --- | --- |
| `step` | `(phase: u32, action: u32) -> u32` | apply action, return resulting phase number; unknown actions are no-ops |
| `can_shell` | `(phase: u32) -> u32` | `1` only in approved, otherwise `0` |

Starting phase is `0` (idle). The accepted transition table is the same as the
studio simulation policy with the fixed real guest command:

| from \ action | reset | request | allow | deny | expire |
| --- | --- | --- | --- | --- | --- |
| idle | idle | pending | idle | idle | idle |
| pending | idle | pending | approved | denied | expired |
| approved | idle | pending | approved | approved | approved |
| denied | idle | pending | denied | denied | denied |
| expired | idle | pending | expired | expired | expired |

## Build and tests

```sh
cd rainroom/studio/policy
node build.mjs          # runs PsychoScript VM, regenerates table, builds wasm
blood test              # real Blood tests for the policy and exports
node test.mjs           # wasm zero-import/export/transition tests
```

`build.mjs` finds `wasm-ld` on `PATH`, via `BLOOD_WASM_LD`, or in the rustup
toolchain (using `gcc-ld/wasm-ld` or symlinking `rust-lld` as
`target/toolchain/bin/wasm-ld`).
