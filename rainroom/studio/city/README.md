# Rain Room city (Blood 0.0.25 wasm32)

Port of the heavy recurring city animation math from the city renderer to a
wasm32 Blood library, batched per frame:

- **Vehicles** (`motorpool.js` `motor(t, d, slot)`): all 24 street.js cars in
  one call, order matching street.js (`d=+1` slots 0..11, then `d=-1`).
- **Neon** (`tokyo.js` `flicker(t, i)` / `spill(t)`): all seven circuit
  flickers and the spill mean in one call. The arcade signs and their
  halos share a separate clock. Each damaged sign dims once per outage.
- **Glass drops** (`tokyo.js` live drops): all 42 drops' `[y, x]` in one call.

- Sources: `src/state.blood`, `src/vehicle.blood`, `src/flicker.blood`,
  `src/drops.blood`
- Host adapter: `adapter.mjs` (`makeCityMotion`, `citySource`, `CITY_LAYOUT`)
- Artifact: `target/city.wasm` (0 imports, exported memory)

## Build and test

Run from `rainroom/studio/city`:

```sh
./build.sh
```

`build.sh` locates `wasm-ld` (via `BLOOD_WASM_LD`, `PATH`, or the isolated
Rust toolchain glob) and runs:

```sh
BLOOD_WASM_LD="$WASM_LD" blood build city --target wasm32 --emit cdylib -o target/city.wasm
blood test
blood check
blood lint
```

`blood test` runs the native Blood suite; `blood check` and
`blood lint` must stay clean.

## State and ABI

One shared `@repr(C) CityState` (236 f64 = 1888 bytes) lives in the module's
exported linear memory:

1. Instantiate the module (no imports).
2. `state = blood_alloc(city_state_size(), 8) >>> 0`.
3. `city_init(state)`.
4. `view = new Float64Array(memory.buffer, state, city_state_len())`.

| offset (f64) | length | contents |
| --- | --- | --- |
| 0 | 144 | fleet: 24 cars × `[x, z, yaw, brake, scale, active]` |
| 144 | 8 | lights: `flicker(t, 0..6)`, then `spill(t)` at 151 |
| 152 | 84 | drops: 42 × `[y, x]` |

`active` is `1.0` or `0.0`.

### Exports

```text
city_state_size() -> u32
city_state_len() -> u32
city_init(s)
city_fleet(s, t: f64)      // fills fleet[0..143]
city_lights(s, t: f64)     // fills lights[0..7]
arcade_light(t: f64, sign: u32) -> f64
city_drops(s, t: f64)      // fills drops[0..83]
```

## window.cityMotion contract

`makeCityMotion(wasmExports)` wraps the raw exports with per-`t` memoization so
repeated reads inside one frame reuse a single wasm call:

```js
const motion = makeCityMotion(instance.exports);
window.cityMotion = motion;
```

- `fleet(t)` → `Float64Array(144)`, stable view into state. One
  `city_fleet(state, t)` call per new `t`.
- `flicker(t, i)` → f64 for circuit `i` (0..6). First call at a new `t`
  runs `city_lights(state, t)`, computing all seven + spill.
- `spill(t)` → f64 mean of the seven circuits; shares the same `city_lights`
  call as `flicker`.
- `arcade(t, id)` → intensity for a single sign and its halo.
- `drop(t, i)` → `[y, x]` for drop `i` (0..41). First call at a new `t`
  runs `city_drops(state, t)`, computing all 42 drops.

The adapter re-arms its typed-array view if linear memory grows and detaches it.

## Source transforms

`citySource(source, filename)` returns a string transform for build.mjs.
`filename` may be a basename or full path; other files pass through unchanged.
A missing anchor throws `citySource: <label> transform anchor not found`,
so upstream source drift fails the build loudly.

- `street.js`: replaces the fleet loop in the `return t=>{...}` frame closure
  with `const F=window.cityMotion.fleet(t+1.24)` and indexed reads from `F`.
- `tokyo.js`: replaces `flicker`/`spill` with `window.cityMotion` calls and
  each glass drop's live closure body with `window.cityMotion.drop(t,i)`.
- `arcade.js`: passes the sign number and time to `arcade_light`.

## Verification

Run `blood test`, `blood check` and `blood lint` here. After a studio build,
run `node city/plates.mjs` and `node city/glazing.mjs` from `studio/` for
pixel comparisons with the shared viewer and expanded district.
