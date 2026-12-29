// optimize-wasm.mjs
//
// Reproducible, safe WASM release postprocessing for the local Blood 0.0.25
// web modules (session.wasm, actor.wasm, camera.wasm, policy.wasm). It does
// NOT touch guest (unkernel) or phone (phone_bg) artifacts.
//
// What it does (and only this):
//   * Strips the debug-only custom sections that carry no runtime meaning:
//       "name"            (function/local label names)
//       "producers"       (toolchain version metadata)
//       "sourceMappingURL" (source map pointer)
//       any ".debug_*"    (DWARF debug information)
//     Everything else — type, import, function, table, memory, global, export,
//     start, element, code, data sections and any non-debug custom section
//     (e.g. "target_features") — is preserved byte-for-byte.
//   * Verifies the result is a valid module whose import and export surface is
//     byte-identical to the input, using the host WebAssembly engine as the
//     authority (not a re-implemented parser).
//
// It is deliberately conservative:
//   * No instruction rewriting, no LEB128 re-encoding, no dead-code/function
//     elimination, no re-linking. Those optimizations belong to the compiler
//     (`blood build --release --opt z --lto full`) and to wasm-opt, which is
//     not installed here and cannot be installed per project constraints.
//   * It never writes to the input path. `optimizeWasm` is a pure function
//     that returns the optimized bytes; the caller decides where they go.
//
// Usage:
//   import { optimizeWasm } from "./optimize-wasm.mjs";
//   const result = optimizeWasm("dist/session.wasm");   // returns report + bytes
//   writeFileSync("dist/session.wasm", result.bytes);   // explicit, by caller
//
// Or as a CLI (writes <name>.opt.wasm next to the input, never over the input):
//   node optimize-wasm.mjs dist/session.wasm

import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

const WASM_MAGIC = 0x6d736100; // "\0asm"

// Custom sections that are pure debug metadata and safe to drop. "target_features",
// "linking", and unknown custom sections are intentionally NOT in this set: they
// can carry runtime or toolchain meaning and are preserved untouched.
const DEBUG_CUSTOM_SECTIONS = new Set(["name", "producers", "sourceMappingURL"]);
const isDebugCustom = (name) =>
  DEBUG_CUSTOM_SECTIONS.has(name) || name.startsWith(".debug");

// --- Minimal LEB128 reader (exact for u32 via Number arithmetic) -------------
function readULEB(buf, off) {
  let value = 0;
  let shift = 0;
  let byte;
  do {
    if (off >= buf.length) throw new Error("truncated LEB128 in wasm binary");
    byte = buf[off++];
    value += (byte & 0x7f) * 2 ** shift;
    shift += 7;
  } while (byte & 0x80);
  return { value, next: off };
}

function readName(buf, off) {
  const { value: length, next } = readULEB(buf, off);
  if (next + length > buf.length) throw new Error("truncated string in wasm binary");
  return { value: buf.toString("utf8", next, next + length), next: next + length };
}

// --- Section splitting -------------------------------------------------------
// Returns an array of { id, name, rawStart, rawEnd } where rawStart is the
// offset of the section id byte and rawEnd is one past the section payload, so
// `buf.subarray(rawStart, rawEnd)` reproduces the section exactly.
function splitSections(buf) {
  if (buf.length < 8) throw new Error("not a wasm binary (shorter than 8 bytes)");
  if (buf.readUInt32LE(0) !== WASM_MAGIC) throw new Error("bad wasm magic: not a wasm binary");
  const version = buf.readUInt32LE(4);
  if (version !== 1) throw new Error(`unsupported wasm binary version ${version}`);

  const sections = [];
  let off = 8;
  while (off < buf.length) {
    const rawStart = off;
    const id = buf[off++];
    if (id > 13) throw new Error(`unknown section id ${id} at offset ${rawStart}`);
    const { value: size, next } = readULEB(buf, off);
    off = next;
    const payloadStart = off;
    const end = off + size;
    if (end > buf.length) throw new Error("section extends past end of file");
    let name = null;
    if (id === 0) name = readName(buf, payloadStart).value;
    sections.push({ id, name, rawStart, rawEnd: end });
    off = end;
  }
  return sections;
}

// --- Semantic verification using the host engine ------------------------------
// `new WebAssembly.Module` validates the binary; `.imports`/`.exports` are the
// authoritative import/export surfaces. Returns a plain-JSON-comparable report
// or throws if either module fails to parse.
function moduleSurface(bytes) {
  const module = new WebAssembly.Module(bytes); // throws on invalid binary
  return {
    imports: WebAssembly.Module.imports(module).map((i) => ({
      module: i.module,
      name: i.name,
      kind: i.kind,
    })),
    exports: WebAssembly.Module.exports(module).map((e) => ({
      name: e.name,
      kind: e.kind,
    })),
  };
}

function surfacesEqual(a, b) {
  if (a.imports.length !== b.imports.length || a.exports.length !== b.exports.length) {
    return false;
  }
  const key = (x) => `${x.module}\u0000${x.name}\u0000${x.kind}`;
  const ekey = (x) => `${x.name}\u0000${x.kind}`;
  for (let i = 0; i < a.imports.length; i++) {
    if (key(a.imports[i]) !== key(b.imports[i])) return false;
  }
  for (let i = 0; i < a.exports.length; i++) {
    if (ekey(a.exports[i]) !== ekey(b.exports[i])) return false;
  }
  return true;
}

// --- Core --------------------------------------------------------------------
/**
 * Optimize a wasm file by stripping debug metadata only.
 *
 * @param {string} path Path to a .wasm file (Blood web module).
 * @returns {{
 *   path: string,
 *   originalSize: number,
 *   optimizedSize: number,
 *   bytesSaved: number,
 *   stripped: string[],
 *   keptCustomSections: string[],
 *   imports: {module: string, name: string, kind: string}[],
 *   exports: {name: string, kind: string}[],
 *   verified: boolean,
 *   bytes: Uint8Array,
 * }}
 *   The optimized module bytes (not written to disk) plus a verification report.
 */
export function optimizeWasm(path) {
  const input = readFileSync(path);

  const sections = splitSections(input);
  const stripped = [];
  const keptCustomSections = [];
  const kept = [];

  for (const section of sections) {
    if (section.id === 0) {
      if (isDebugCustom(section.name)) {
        stripped.push(section.name);
        continue; // drop the whole section (id byte + size + payload)
      }
      keptCustomSections.push(section.name);
    }
    kept.push(input.subarray(section.rawStart, section.rawEnd));
  }

  const output = Buffer.concat([input.subarray(0, 8), ...kept]);

  // Authoritative verification against the host WebAssembly engine.
  const inputSurface = moduleSurface(input);
  const outputSurface = moduleSurface(output);
  const verified = surfacesEqual(inputSurface, outputSurface);

  return {
    path,
    originalSize: input.length,
    optimizedSize: output.length,
    bytesSaved: input.length - output.length,
    stripped,
    keptCustomSections,
    imports: outputSurface.imports,
    exports: outputSurface.exports,
    verified,
    bytes: output,
  };
}

// --- CLI (optional): writes <name>.opt.wasm beside the input, never over it --
function main() {
  const targets = process.argv.slice(2);
  if (targets.length === 0) {
    console.error("usage: node optimize-wasm.mjs <file.wasm> [<file.wasm> ...]");
    process.exit(2);
  }
  let failed = false;
  for (const path of targets) {
    try {
      const result = optimizeWasm(path);
      const out = join(dirname(path), basename(path).replace(/\.wasm$/, "") + ".opt.wasm");
      writeFileSync(out, result.bytes);
      console.log(
        `${basename(path)}: ${result.originalSize} -> ${result.optimizedSize} bytes ` +
          `(-${result.bytesSaved}) stripped=${JSON.stringify(result.stripped)} ` +
          `verified=${result.verified} -> ${out}`,
      );
    } catch (error) {
      failed = true;
      console.error(`${basename(path)}: FAILED: ${error.message}`);
    }
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
