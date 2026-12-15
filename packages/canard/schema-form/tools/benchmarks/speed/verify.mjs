// CLI entry: verify actual arm identity, every authored cell, or controlled synthetic slowdown.
import assert from 'node:assert/strict';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';

import { startArm } from './arm.mjs';
import { selectCells } from './catalog.mjs';
import { digest, readJson } from './io.mjs';
import { cache } from './paths.mjs';
import { protocol } from './protocol.mjs';
import { measureCell } from './sampling.mjs';
import { controlPasses } from './summarize.mjs';
import { readArtifact } from './verifyArtifact.mjs';

const { values } = parseArgs({
  options: {
    arms: { type: 'string', default: join(cache, 'arms.json') },
    check: { type: 'string', default: 'bindings' },
    cell: { type: 'string', multiple: true },
  },
});
const inputs = readJson(values.arms);
assert.equal(
  readArtifact(inputs.base.manifest).ajvVersion,
  readArtifact(inputs.candidate.manifest).ajvVersion,
);

/** Perturb the one public setValue dispatch visited by the commit fixture. */
function makeSynthetic(arm, iterations) {
  const artifact = readArtifact(arm.manifest);
  const original = join(dirname(arm.manifest), 'tree', artifact.copy);
  const source = readFileSync(original, 'utf8');
  const anchor =
    /^(\s*setValue\(value, option = SetValueOption\.Overwrite\) \{)$/gm;
  assert.equal(
    [...source.matchAll(anchor)].length,
    1,
    'Expected one public write body',
  );
  const bytes = source.replace(
    anchor,
    '$1\n' +
      [
        '    globalThis.speedBindingCalls = (globalThis.speedBindingCalls ?? 0) + 1;',
        '    let accumulator = globalThis.speedBindingAccumulator ?? 0;',
        '    for (let index = 0; index < ' +
          iterations +
          '; index++) accumulator = Math.imul(accumulator ^ index, 1664525) + 1013904223 | 0;',
        '    globalThis.speedBindingAccumulator = accumulator;',
      ].join('\n'),
  );
  const hash = digest(bytes);
  const path = join(
    dirname(original),
    'speed-synthetic-' + process.pid + '-' + hash + '.mjs',
  );
  writeFileSync(path, bytes, { flag: 'wx' });
  return { path, hash };
}

/** Compare a slowed copy against the same original on each side in turn. */
async function proveSlowdown() {
  const cell = { id: 'commit', width: 256 };
  const plain = { base: inputs.base, candidate: inputs.base };
  const original = await measureCell(cell, plain);
  assert.ok(original.ratio, original.reason);
  const iterations = Math.max(
    10_000,
    Math.ceil(12_000_000 * original.base.time.median),
  );
  const synthetic = makeSynthetic(inputs.base, iterations);
  try {
    const instrumented = { ...inputs.base, synthetic };
    const probe = await startArm(instrumented);
    try {
      const observation = await probe.receive({ cell, kind: 'probe' });
      assert.equal(
        observation.observationHash,
        original.base.observationHash,
        observation.reason,
      );
      assert.equal(observation.calls, 1);
    } finally {
      await probe.close();
    }
    const slowerCandidate = await measureCell(cell, {
      ...plain,
      candidate: instrumented,
    });
    const slowerBase = await measureCell(cell, {
      ...plain,
      base: instrumented,
    });
    const restored = await measureCell(cell, plain);
    for (const [result, role] of [
      [slowerCandidate, 'candidate'],
      [slowerBase, 'base'],
    ])
      for (const round of result.rounds)
        for (const slot of round.slots)
          assert.equal(slot.calls, slot.role === role ? slot.count : 0);
    console.log(
      JSON.stringify({
        iterations,
        syntheticHash: synthetic.hash,
        original,
        slowerCandidate,
        slowerBase,
        restored,
      }),
    );
    assert.ok(slowerCandidate.ratio?.median > 2, slowerCandidate.reason);
    assert.ok(slowerBase.ratio?.median < 0.5, slowerBase.reason);
    assert.ok(
      controlPasses(restored.ratio, protocol.aa),
      'Restored A/A exceeded its bound',
    );
  } finally {
    rmSync(synthetic.path, { force: true });
  }
}

if (values.check === 'slowdown') {
  await proveSlowdown();
} else {
  assert.ok(['bindings', 'catalog', 'counterexamples'].includes(values.check));
  const cells = values.cell
    ? selectCells('focus', values.cell)
    : values.check === 'catalog'
      ? selectCells('full')
      : values.check === 'counterexamples'
        ? selectCells('standard').filter(({ width }) => width === 64)
        : selectCells('focus', [
            'commit=64',
            'array-push=64',
            'context-change=64',
            'batch-write=64',
            'validate-request=64',
          ]);
  for (const cell of cells) {
    const result = await measureCell(cell, inputs, { probesOnly: true });
    const diagnostics = {
      id: cell.id,
      width: cell.width,
      reason: result.reason,
    };
    for (const role of ['base', 'candidate']) {
      const { status, refusal, reason, fields, liveNodes } = result[role];
      diagnostics[role] = { status, refusal, reason, fields, liveNodes };
      if (values.check === 'counterexamples' && status === 'ok') {
        const arm = await startArm(inputs[role]);
        try {
          const negative = await arm.receive({ cell, kind: 'counterexample' });
          assert.equal(
            negative.status,
            'invalid',
            'Counterexample survived: ' + cell.id,
          );
          assert.equal(negative.phase, 'observation', negative.reason);
          diagnostics[role].counterexample = 'caught';
        } finally {
          await arm.close();
        }
      }
    }
    console.log(JSON.stringify(diagnostics));
    if (result.verdict === 'invalid') process.exitCode = 1;
  }
}
