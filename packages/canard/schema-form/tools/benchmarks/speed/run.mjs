// CLI entry: prepare pinned archives or reuse prepared arms, then record validated measurements.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { arch, cpus, platform, release, totalmem } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { assertCleanInputs, readEvidence } from './buildEvidence.mjs';
import { describeCell, selectCells } from './catalog.mjs';
import { digest, readJson } from './io.mjs';
import { cache, packagePath, repository } from './paths.mjs';
import { protocol } from './protocol.mjs';
import { measureCell } from './sampling.mjs';
import { controlPasses } from './summarize.mjs';
import { countResults, summarizeControls } from './validate.mjs';
import { readArtifact } from './verifyArtifact.mjs';
import { writeRecord } from './writeRecord.mjs';
import { writeSummary } from './writeSummary.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    arms: { type: 'string' },
    candidate: { type: 'string' },
    cell: { type: 'string', multiple: true },
    diagnostic: { type: 'boolean' },
    provisional: { type: 'string' },
    evidence: { type: 'string' },
    'evidence-commit': { type: 'string' },
    output: { type: 'string' },
    'output-directory': { type: 'string' },
    step: { type: 'string', default: '00-floor' },
  },
});
const mode = positionals[0] ?? 'focus';
assert.ok(positionals.length <= 1);
assert.ok(!(values.output && values['output-directory']));
assert.match(values.step, /^\d{2}-[a-z0-9-]+$/);
const requested = values.cell ?? [];
const selected = selectCells(mode, requested);
const startedUtc = new Date().toISOString();
const git = (...args) =>
  execFileSync('git', args, { cwd: repository }).toString().trimEnd();
const head = git('rev-parse', '--verify', 'HEAD^{commit}');
const candidate = values.candidate ?? head;
assert.match(candidate, /^[a-f0-9]{40}$/);
if (candidate !== head) git('merge-base', '--is-ancestor', candidate, head);
let evidence = null;
if (values.provisional) {
  assert.equal(mode, 'standard', 'A provisional sweep uses standard mode');
  assert.ok(!values.diagnostic && !values.evidence);
}
if (!values.diagnostic && !values.provisional && mode !== 'focus') {
  assertCleanInputs();
  evidence = readEvidence(values.evidence, candidate, values['evidence-commit']);
}

const manifest = values.arms ?? join(cache, 'arms.json');
if (!values.arms)
  execFileSync(
    process.execPath,
    [
      fileURLToPath(new URL('./prepare.mjs', import.meta.url)),
      '--candidate',
      candidate,
      ...(!evidence ? ['--diagnostic'] : []),
    ],
    { stdio: 'inherit' },
  );
const inputs = readJson(manifest);
assert.deepEqual(Object.keys(inputs).sort(), ['base', 'candidate']);
for (const arm of Object.values(inputs))
  assert.deepEqual(
    Object.keys(arm).sort(),
    ['manifest', 'ref'],
    'Formal runner accepts only prepared archive descriptors',
  );
assert.equal(inputs.base.ref, 'refs/tags/' + protocol.references.base[0]);
const arms = Object.fromEntries(
  Object.entries(inputs).map(([role, { manifest: path, ref }]) => [
    role,
    { ...readArtifact(path), ref },
  ]),
);
assert.equal(arms.base.input.commit, protocol.references.base[1]);
const commit = arms.candidate.input.commit;
if (!values.diagnostic || values.candidate) assert.equal(commit, candidate);
assert.equal(arms.base.ajvVersion, arms.candidate.ajvVersion);
if (arms.base.input.commit !== arms.candidate.input.commit)
  assert.notEqual(
    arms.base.productHash,
    arms.candidate.productHash,
    'Different commits submitted identical bundles',
  );

const speedPath = fileURLToPath(new URL('./', import.meta.url));
const harness = Object.fromEntries(
  readdirSync(speedPath)
    .filter((name) => name.endsWith('.mjs'))
    .sort()
    .map((name) => [name, digest(readFileSync(join(speedPath, name)))]),
);
const processors = cpus();
const environment = {
  model:
    platform() === 'darwin'
      ? execFileSync('sysctl', ['-n', 'hw.model']).toString().trim()
      : null,
  cpu: processors[0]?.model ?? null,
  cores: processors.length,
  memoryBytes: totalmem(),
  os: platform(),
  kernel: release(),
  arch: arch(),
  node: process.version,
  v8: process.versions.v8,
  flags: protocol.flags,
};
const begin = performance.now();
const deadline = begin + protocol.budgetsMs[mode];
const controls = [];
const cells = [];
const sameArms = { base: inputs.base, candidate: inputs.base };

/** Preserve each selected cell even when its execution is blocked by the mode budget. */
function skipped(cell) {
  const reason = 'Mode wall-time budget exhausted';
  const arm = { status: 'notMeasured', time: null, refusal: null, reason };
  return {
    ...describeCell(cell),
    base: arm,
    candidate: arm,
    rounds: [],
    ratio: null,
    reason,
    verdict: 'notMeasured',
  };
}

for (const label of protocol.core) {
  const [cell] = selectCells('focus', [label]);
  const attempts = [
    performance.now() < deadline
      ? await measureCell(cell, sameArms, { deadline })
      : skipped(cell),
  ];
  if (
    !controlPasses(attempts[0].ratio, protocol.aa) &&
    performance.now() < deadline
  ) {
    await setTimeout(250);
    attempts.push(await measureCell(cell, sameArms, { deadline }));
  }
  controls.push({ ...cell, attempts });
  const ratio = attempts.at(-1).ratio;
  console.log(
    'A/A',
    label,
    ratio,
    controlPasses(ratio, protocol.aa) ? '' : 'noisy',
  );
}

for (const cell of selected) {
  const result =
    performance.now() < deadline
      ? await measureCell(cell, inputs, { deadline })
      : skipped(cell);
  cells.push(result);
  const format = (arm) =>
    arm.time?.median.toFixed(6) ??
    (arm.refusal ? 'refused(' + arm.refusal + ')' : arm.status);
  console.log(
    cell.id + '=' + cell.width,
    format(result.candidate),
    '/',
    format(result.base),
    result.ratio,
    result.reason ?? '',
  );
}
const wallMs = performance.now() - begin;
const totals = countResults(cells);
const noise = summarizeControls(controls);
const runId = randomUUID().slice(0, 12);
const endedUtc = new Date().toISOString();
const isValid = !totals.invalid && !totals.notMeasured && !noise.noisy.length;
const record = {
  format: protocol.format,
  runId,
  step: values.step,
  mode,
  requested,
  command: process.argv.slice(1),
  startedUtc,
  endedUtc,
  wallMs,
  evidence,
  isValid,
  diagnostic: Boolean(values.diagnostic) || mode === 'focus',
  provisional: values.provisional ?? null,
  protocol,
  environment,
  harness,
  arms,
  cells,
  totals,
  controls: { cells: controls, ...noise },
  diagnostics: {},
};
const name =
  endedUtc.replace(/[:.]/g, '-') +
  '-' +
  commit.slice(0, 12) +
  '-' +
  runId +
  '.json';
const root = join(repository, packagePath);
const path =
  values.output ??
  join(
    values['output-directory'] ?? join(root, 'tools/step-engine/out/speed'),
    name,
  );
const summaryName =
  endedUtc.replace(/[:.]/g, '-') +
  '-' +
  commit.slice(0, 12) +
  '-' +
  mode +
  '.tsv';
const summaryPath = join(dirname(path), summaryName);
const retainedPath = evidence
  ? join(
      root,
      'agents-workflow/steps',
      values.step,
      'records/speed-summaries',
      summaryName,
    )
  : null;
writeRecord(path, record);
writeSummary(summaryPath, record);
if (retainedPath) writeSummary(retainedPath, record);
console.log(
  JSON.stringify({
    wallMs,
    epsilon: noise.epsilon,
    noisy: noise.noisy,
    totals,
    isValid,
    path,
    summaryPath,
    retainedPath,
  }),
);
if (!isValid) process.exitCode = 1;
