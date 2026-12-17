// Contract suite, first cases (plan-3 section 6, corrections 8 and 9): the frame invariants of every outcome over a
// seeded stream of plain-form operations. Imports the contract types, describeBlueprint and the engine factory through
// entry points. Run: node --import tsx --test <this file> (from the schema-form package directory).
import assert from 'node:assert/strict';
import { test } from 'vitest';

import { blueprint } from '../../compile';
import { describeBlueprint } from '../processes/blueprintInput';
import {
  createPropagationEngine,
} from '../processes/prepare/utils/createPropagationEngine';
import type { FormEngine, OccurrenceRef, OperationInput } from '../structures/contract/types/formEngine';
import type { OperationOutcome } from '../structures/contract/types/operationOutcome';
import { expectFrame, takeSnapshot } from './fixtures/engineContract.setup';

const SCHEMA = {
  type: 'object',
  required: ['a'],
  properties: {
    a: { type: 'number', default: 1 },
    b: { type: 'number', controls: { derived: '(../a ?? 0) * 2' } },
    c: { type: 'string', controls: { visible: '(../a ?? 0) > 1', readOnly: '@.ro === true' } },
    d: { type: 'object', properties: { e: { type: 'boolean', default: true }, f: { type: 'integer', nullable: true } } },
  },
};
const VALUES: readonly unknown[] = [0, 2, 5, 'x', null, true, undefined, { z: 1 }, 2.5];

function nextRandom(seed: number): () => number {
  let state = seed;
  return () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);
}

function streamOperation(engine: FormEngine, random: () => number): OperationInput {
  const refs = [...takeSnapshot(engine).keys()];
  const target = refs[Math.floor(random() * refs.length)] as OccurrenceRef;
  const value = VALUES[Math.floor(random() * VALUES.length)];
  const randomValue = random();
  if (randomValue < 0.5) return { kind: 'write', target, value, mode: random() < 0.8 ? 'replace' : 'merge', origin: 'call' };
  if (randomValue < 0.7) return { kind: 'context', value: { ro: random() < 0.5 } };
  if (randomValue < 0.85) return { kind: 'reset', target };
  return { kind: 'load', scope: random() < 0.5 ? 'mount' : 'formReset', value: { a: value, d: { e: false } } };
}

test('every outcome of a plain-form stream holds the frame invariants', () => {
  const services = { disableAutomaticWrites: false, unsetOnInactive: false, resolvers: [] };
  for (let seed = 1; seed <= 8; seed++) {
    const engine = createPropagationEngine(describeBlueprint(blueprint(SCHEMA)), { initialData: undefined, context: {} });
    assert.ok(!('unsupported' in engine), 'the schema is a plain form');
    const random = nextRandom(seed);
    let before = takeSnapshot(engine);
    const mounted = engine.operate({ kind: 'load', scope: 'mount', value: { a: 3, x: 1 } }, services);
    assert.equal(mounted.kind, 'settled');
    if (mounted.kind === 'settled') expectFrame(before, takeSnapshot(engine), mounted);
    for (let step = 0; step < 300; step++) {
      before = takeSnapshot(engine);
      const outcome: OperationOutcome = engine.operate(streamOperation(engine, random), services);
      assert.equal(outcome.kind, 'settled');
      if (outcome.kind === 'settled') expectFrame(before, takeSnapshot(engine), outcome);
    }
  }
});
