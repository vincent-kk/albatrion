import assert from 'node:assert/strict';
import test from 'node:test';

import { compareRecords } from '../compare.mjs';

const ratio = { median: 1.3, q1: 1.21, q3: 1.35 };
const cell = {
  series: 'binding-diagnostic-v1',
  id: 'commit',
  width: 64,
  scenarioVersion: 1,
  inputHash: 'constant',
  ratio,
  verdict: 'paired',
  base: { status: 'ok' },
  candidate: { status: 'ok' },
};
const record = {
  arms: { base: { productHash: 'constant' } },
  protocol: {},
  harness: {},
  environment: {},
  cells: [cell],
  controls: { epsilon: 0.06, noisy: [] },
};

test('self comparison produces one and a denominator change suppresses division', () => {
  assert.equal(compareRecords(record, record)[0].delta, 1);
  const different = { ...record, arms: { base: { productHash: 'other' } } };
  assert.equal(compareRecords(record, different)[0].delta, null);
  assert.deepEqual(compareRecords(record, different)[0].reasons, [
    'denominator',
  ]);
});

test('comparison reports missing cells, named refusal transitions, and noisy controls', () => {
  assert.ok(
    compareRecords(record, { ...record, cells: [] })[0].reasons.includes(
      'missing-cell',
    ),
  );
  const refused = {
    ...cell,
    ratio: null,
    verdict: 'unpaired',
    candidate: { status: 'refused', refusal: 'gate' },
  };
  const previous = { ...record, cells: [refused] };
  assert.deepEqual(compareRecords(previous, record)[0].transition, [
    ['candidate', 'gate', 'ok'],
  ]);
  assert.deepEqual(compareRecords(record, previous)[0].transition, [
    ['candidate', 'ok', 'gate'],
  ]);
  const noisy = { ...record, controls: { epsilon: 0.1, noisy: ['commit=64'] } };
  assert.equal(compareRecords(record, noisy)[0].delta, null);
  assert.ok(compareRecords(record, noisy)[0].reasons.includes('noisy-control'));
});
