// Loaded by Node for the named source baselines after materialization.
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBundle } from '../harness/bundle-build.mjs';

const [name, destination] = process.argv.slice(2);
const host = process.env.STEP_ENGINE_BASELINE_PACKAGE_ROOT;
if (!['before-arrays', 'g0', 'br9'].includes(name)) {
  console.error('Usage: node baselines/build.mjs before-arrays|g0|br9 [OUTPUT]');
  process.exit(2);
}
if (!host) {
  console.error('Set STEP_ENGINE_BASELINE_PACKAGE_ROOT to the historical schema-form package.');
  process.exit(2);
}

const out = fileURLToPath(new URL('../out/', import.meta.url));
const source = resolve(out, 'baselines', name);
const output = resolve(destination || resolve(out, name, 'index.mjs'));
await mkdir(dirname(output), { recursive: true });
await buildBundle(source, output, resolve(host), true);
