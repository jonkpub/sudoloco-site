// Build objects/target/objects.wasm from Blood source.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
function findWasmLd() {
  if (process.env.BLOOD_WASM_LD && existsSync(process.env.BLOOD_WASM_LD)) return process.env.BLOOD_WASM_LD
  for (const dir of (process.env.PATH || '').split(':')) {
    const candidate = join(dir, 'wasm-ld')
    if (existsSync(candidate)) return candidate
  }
  // Rustup toolchains (including the session vault under $TMPDIR/opencode).
  const roots = [process.env.RUSTUP_HOME, join(homedir(), '.rustup')].filter(Boolean)
  const vault = join(tmpdir(), 'opencode')
  if (existsSync(vault)) {
    for (const dir of readdirSync(vault)) {
      if (dir.startsWith('sl-vault')) roots.push(join(vault, dir, 'rustup'))
    }
  }
  for (const root of roots) {
    const toolchains = join(root, 'toolchains')
    if (!existsSync(toolchains)) continue
    for (const toolchain of readdirSync(toolchains)) {
      const rustlib = join(toolchains, toolchain, 'lib', 'rustlib')
      if (!existsSync(rustlib)) continue
      for (const target of readdirSync(rustlib)) {
        for (const name of ['wasm-ld', 'rust-lld']) {
          const candidate = join(rustlib, target, 'bin', name === 'wasm-ld' ? 'gcc-ld' : '', name)
          if (existsSync(candidate)) return candidate
        }
      }
    }
  }
  return null
}
const wasmLd = findWasmLd()
if (!wasmLd) throw Error('objects/build.mjs: set BLOOD_WASM_LD to a wasm-ld binary')
const env = { ...process.env, BLOOD_WASM_LD: wasmLd }
const bin = dirname(wasmLd)
if (!(env.PATH || '').split(':').includes(bin)) env.PATH = bin + ':' + (env.PATH || '')
mkdirSync(join(here, 'target'), { recursive: true })
execFileSync('blood', ['build', 'objects', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '-o', 'target/objects.wasm'], { cwd: here, env, stdio: 'inherit' })
