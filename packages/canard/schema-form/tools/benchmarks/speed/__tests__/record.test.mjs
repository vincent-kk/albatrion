import assert from 'node:assert/strict';
import test from 'node:test';

import { classifyFailure } from '../binding.mjs';
import { describeCell } from '../catalog.mjs';
import { protocol } from '../protocol.mjs';
import { slotOrder } from '../sampling.mjs';
import { summarizeRounds } from '../summarize.mjs';
import {
  countResults,
  summarizeControls,
  validateCell,
  validateRecord,
} from '../validate.mjs';

function paired(id, width) {
  const description = describeCell({ id, width });
  const roles = ['base', 'candidate'];
  const rounds = Array.from({ length: protocol.rounds }, (_, round) => {
    const order = slotOrder(description.order + round, roles);
    return {
      round,
      count: 2,
      minMs: 1,
      order,
      accepted: true,
      slots: order.map((role) => ({ role, count: 2, ms: 3 })),
    };
  });
  const { base, candidate, ratio } = summarizeRounds(rounds);
  return {
    ...description,
    rounds,
    ratio,
    verdict: 'paired',
    base: { status: 'ok', observationHash: 'match', time: base },
    candidate: { status: 'ok', observationHash: 'match', time: candidate },
  };
}

test('raw accepted rounds must contain every slot and reproduce the stated ratio', () => {
  const cell = paired('commit', 64);
  validateCell(cell);
  cell.rounds.at(-1).slots.pop();
  assert.throws(() => validateCell(cell), /Missing accepted slot/);
  const edited = paired('commit', 64);
  edited.ratio.median = 1.01;
  assert.throws(() => validateCell(edited));
});

test('double refusal preserves the original name but cannot carry a ratio or a time', () => {
  const refusal = {
    status: 'refused',
    phase: 'load',
    code: 'UnknownJsonSchema',
    refusal: 'ref',
    reason: 'Unsupported',
    observationHash: null,
    time: null,
  };
  const cell = {
    ...describeCell({ id: 'load', width: 64 }),
    verdict: 'unpaired',
    base: refusal,
    candidate: { ...refusal },
    rounds: [],
    ratio: null,
  };
  validateCell(cell);
  cell.candidate.time = 1;
  assert.throws(() => validateCell(cell), /has timing/);
});

test('reviewed base mismatch preserves a valid standalone candidate and no ratio', () => {
  const cell = paired('object-write', 64);
  const rounds = cell.rounds.map((round) => ({
    ...round,
    order: ['candidate', 'candidate'],
    slots: round.slots.filter(({ role }) => role === 'candidate'),
  }));
  const standalone = {
    ...cell, rounds, ratio: null, verdict: 'incomparable',
    reason: 'base differs from the expectation',
    base: { status: 'incomparable', time: null, observed: { v0: 1 }, expected: { v0: 2 } },
  };
  validateCell(standalone);
  assert.ok(standalone.candidate.time);
  assert.equal(countResults([standalone]).standalone, 1);
  assert.throws(() => validateCell({ ...standalone, ratio: cell.ratio }));
});

test('refusal detection deduplicates only identical originals and rejects late or malformed errors', () => {
  class SchemaError extends Error {
    code = 'UnknownJsonSchema';
    details = { refusal: 'controls.injectTo' };
  }
  const engine = {
    isJSONSchemaError: (error) => error instanceof SchemaError,
    FormErrorCode: { UnknownJsonSchema: 'UnknownJsonSchema' },
  };
  const error = new SchemaError('Unsupported');
  assert.equal(
    classifyFailure(engine, [error], 'load').refusal,
    'controls.injectTo',
  );
  assert.equal(
    classifyFailure(engine, [error, error], 'load').status,
    'refused',
  );
  assert.equal(
    classifyFailure(engine, [error, new SchemaError('Unsupported')], 'load')
      .status,
    'invalid',
  );
  assert.equal(classifyFailure(engine, [error], 'operation').status, 'invalid');
  error.details = {};
  assert.equal(classifyFailure(engine, [error], 'load').status, 'invalid');
});

test('selected record keys cannot be duplicated or omitted', () => {
  const cells = [paired('commit', 64), paired('leaf-write', 256)];
  const controls = protocol.core.map((entry) => {
    const [id, width] = entry.split('=');
    return { id, width: Number(width), attempts: [paired(id, Number(width))] };
  });
  const input = { commit: protocol.references.base[1] };
  const record = {
    format: protocol.format,
    protocol,
    startedUtc: '2026-12-15T01:00:00Z',
    endedUtc: '2026-12-15T01:00:01Z',
    runId: 'fixture',
    step: '00-floor',
    wallMs: 1000,
    mode: 'focus',
    requested: ['commit=64', 'leaf-write=256'],
    arms: { base: { input }, candidate: { input } },
    cells,
    controls: { cells: controls, ...summarizeControls(controls) },
    totals: countResults(cells),
    isValid: true,
  };
  assert.equal(validateRecord(record), true);
  assert.throws(
    () => validateRecord({ ...record, cells: [cells[0], cells[0]] }),
    /Incorrect cell identity/,
  );
  assert.throws(
    () => validateRecord({ ...record, cells: [cells[0]] }),
    /Missing or duplicated cell/,
  );
});
