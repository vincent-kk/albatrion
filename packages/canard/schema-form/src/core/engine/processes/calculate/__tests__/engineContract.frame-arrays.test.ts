// Unit A1, item 5 (proposed for processes/calculate/__tests__/engineContract.frame.test.ts; kept here because unit A1 changes only
// processes/calculate/processes/settle/**): the frame invariants over a seeded stream of array verbs and writes, plus the relocation and
// departure invariants. Run: node --import tsx --test <this file> (from the schema-form package directory).
import assert from 'node:assert/strict';
import { test } from 'vitest';

import { blueprint } from '../../compile';
import { describeBlueprint } from '../processes/blueprintInput';
import {
  createPropagationEngine,
} from '../processes/prepare/utils/createPropagationEngine';
import type { FormEngine, OperationInput } from '../structures/contract/types/formEngine';
import type { OperationOutcome, SettledOutcome } from '../structures/contract/types/operationOutcome';
import { expectFrame, takeSnapshot, type Snapshot } from './fixtures/engineContract.setup';

const ARRAY_SCHEMA = {
  type: 'object',
  properties: {
    t: { type: 'number', default: 5 },
    rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'number', default: 1 }, b: { type: 'number', controls: { derived: '(../a ?? 0) + (../../../t ?? 0)' } }, sub: { type: 'array', items: { type: 'number' } } } } },
    tags: { type: 'array', prefixItems: [{ type: 'string' }], items: { type: 'number', default: 0 } },
  },
};
const VALUES: readonly unknown[] = [undefined, 3, { a: 2 }, { a: 4, sub: [1, 2] }, [1], 'x'];

function nextRandom(seed: number): () => number {
  let state = seed;
  return () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);
}

const sameSegments = (left: readonly unknown[] | undefined, right: readonly unknown[]): boolean =>
  !!left && left.length === right.length && left.every((segment, index) => segment === right[index]);

/** Relocations and departures: a relocation is live on both sides with its previous address; a moved lifetime is listed; a departure was live before; an arrival is in no other list. */
function expectMoves(before: Snapshot, after: Snapshot, outcome: SettledOutcome): void {
  const relocated = new Map(outcome.relocations.map(({ ref, previousSegments }) => [ref, previousSegments]));
  for (const [ref, previous] of relocated) assert.ok(after.has(ref) && sameSegments(before.get(ref)?.segments, previous), `relocation ${ref} keeps its previous address`);
  for (const [ref, reading] of after) {
    const previous = before.get(ref);
    if (previous && !sameSegments(previous.segments, reading.segments)) assert.ok(relocated.has(ref), `lifetime ${ref} moved unlisted`);
  }
  for (const { ref } of outcome.departures) assert.ok(before.has(ref) && !relocated.has(ref), `departure ${ref} was live before and is not relocated`);
  for (const ref of before.keys()) if (!after.has(ref)) assert.ok(outcome.departures.some((entry) => entry.ref === ref), `lifetime ${ref} ended unlisted`);
}

function streamOperation(engine: FormEngine, random: () => number): OperationInput {
  const snapshot = takeSnapshot(engine);
  const arrays = [...snapshot].filter(([, reading]) => reading.kinds.includes('array'));
  const [target, reading] = arrays[Math.floor(random() * arrays.length)];
  const value = VALUES[Math.floor(random() * VALUES.length)];
  const index = Math.floor(random() * (reading.itemCount + 2)) - 1;
  const isTuple = reading.segments[0] === 'tags';
  const randomValue = random();
  if (randomValue < 0.2) return { kind: 'array', target, verb: { kind: 'push', value } };
  if (randomValue < 0.3 && !isTuple) return { kind: 'array', target, verb: { kind: 'insert', index, value } };
  if (randomValue < 0.45 && !isTuple) return { kind: 'array', target, verb: { kind: 'remove', index } };
  if (randomValue < 0.5 && !isTuple) return { kind: 'array', target, verb: { kind: 'pop' } };
  if (randomValue < 0.55 && !isTuple) return { kind: 'array', target, verb: { kind: 'clear' } };
  if (randomValue < 0.7) return { kind: 'array', target, verb: { kind: 'update', index: isTuple ? Math.max(index, 1) : index, value } };
  // A write that vacates a prefix place of `tags` is refused by the core (checkPrefix.ts, Q6): listed in the report.
  const refs = [...snapshot].filter(([, each]) => each.segments.length > 0 && (each.segments[0] !== 'tags' || each.segments.length > 2)).map(([ref]) => ref);
  return { kind: 'write', target: refs[Math.floor(random() * refs.length)], value, mode: 'replace', origin: 'call' };
}

test('every outcome of an array-form stream holds the frame invariants', () => {
  const services = { disableAutomaticWrites: false, unsetOnInactive: false, resolvers: [] };
  for (let seed = 1; seed <= 8; seed++) {
    const engine = createPropagationEngine(describeBlueprint(blueprint(ARRAY_SCHEMA)), { initialData: undefined, context: {} });
    assert.ok(!('unsupported' in engine), 'the schema is in the compiled scope');
    const random = nextRandom(seed);
    let before = takeSnapshot(engine);
    const mounted = engine.operate({ kind: 'load', scope: 'mount', value: { rows: [{ a: 1 }, { sub: [1] }], tags: ['x', 1] } }, services);
    assert.equal(mounted.kind, 'settled');
    if (mounted.kind === 'settled') expectFrame(before, takeSnapshot(engine), mounted);
    for (let step = 0; step < 300; step++) {
      before = takeSnapshot(engine);
      const outcome: OperationOutcome = engine.operate(streamOperation(engine, random), services);
      assert.equal(outcome.kind, 'settled');
      if (outcome.kind !== 'settled') continue;
      const after = takeSnapshot(engine);
      expectFrame(before, after, outcome);
      expectMoves(before, after, outcome);
    }
  }
});
