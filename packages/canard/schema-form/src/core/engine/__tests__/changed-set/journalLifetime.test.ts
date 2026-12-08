// A Solve's journal belongs to that Solve: the projected fields it returns read their children
// lazily with the Solve's projection state, so a later read must neither add to the journal the
// Solve returned nor keep a journal alive through the fields that later operations still hold.
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { afterAll, expect, it, vi } from 'vitest';

import type { SolveJournal } from '../../settle/types/solve';
import { mountForm } from './fixtures/corpus/mountForm';
import { requireAt } from './fixtures/corpus/writeAt';
import { disarmEngineProbe, engineProbe } from './fixtures/probe/engineProbe';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Leaf writes in the run. */
const WRITES = 200;

/** A nested object, a list of objects, a formula and a gated container that closes and reopens. */
const schema = {
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    a: { type: 'number' },
    box: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number', controls: { derived: '../x + 1' } },
      },
      controls: { active: '../on' },
    },
    list: {
      type: 'array',
      items: { type: 'object', properties: { v: { type: 'number' } } },
    },
  },
} as const;

/** Leaf write `ordinal` of the run, cycling through the form's leaves and closing and reopening the box. */
const writeLeaf = (root: ReturnType<typeof mountForm>, ordinal: number) => {
  const turn = ordinal % 5;
  if (turn === 0) requireAt(root, '/a').setValue(ordinal);
  else if (turn === 1) requireAt(root, '/box/x').setValue(ordinal);
  else if (turn === 2) requireAt(root, '/list/1/v').setValue(ordinal);
  else requireAt(root, '/on').setValue(turn === 4);
};

/** The journal's parts, in declaration order. */
const PARTS = [
  'computed',
  'registerTargets',
  'entered',
  'departed',
  'moved',
] as const;

/** Members of every journal part, sorted, so that two readings compare by content. */
const readParts = (journal: SolveJournal) =>
  PARTS.map((part) => `${part}: ${[...journal[part]].sort().join()}`);

afterAll(disarmEngineProbe);

it(`keeps every returned journal unchanged across ${WRITES} later leaf writes`, () => {
  const returned: { journal: SolveJournal; snapshot: string[] }[] = [];
  engineProbe.onSolve = ({ result }) => {
    if (result.kind === 'solved' && result.journal)
      returned.push({
        journal: result.journal,
        snapshot: readParts(result.journal),
      });
  };
  const root = mountForm(schema, {
    on: true,
    a: 0,
    box: { x: 1 },
    list: [{ v: 1 }, { v: 2 }],
  });
  for (let ordinal = 0; ordinal < WRITES; ordinal++) {
    writeLeaf(root, ordinal);
    // A read of every committed value reaches the projections the operation keeps.
    expect(root.value).toBeDefined();
  }
  disarmEngineProbe();
  expect(returned).toHaveLength(198);
  const changed = returned.flatMap(({ journal, snapshot }, ordinal) =>
    readParts(journal).flatMap((members, part) =>
      members === snapshot[part]
        ? []
        : [`solve ${ordinal + 1} was ${snapshot[part]}, now ${members}`],
    ),
  );
  expect(changed).toEqual([]);
});

it(`retains no journal of an earlier operation after ${WRITES} leaf writes`, async () => {
  setFlagsFromString('--expose-gc');
  const collectGarbage: () => void = runInNewContext('gc');
  const journals: { solve: number; part: WeakRef<ReadonlySet<string>> }[] = [];
  let lastReadings: WeakRef<object> | undefined;
  engineProbe.onSolve = ({ result }) => {
    if (result.kind !== 'solved' || !result.journal) return;
    journals.push({
      solve: journals.length + 1,
      part: new WeakRef(result.journal.computed),
    });
    lastReadings = new WeakRef(result.view.fields);
  };
  const root = mountForm(schema, {
    on: true,
    a: 0,
    box: { x: 1 },
    list: [{ v: 1 }, { v: 2 }],
  });
  for (let ordinal = 0; ordinal < WRITES; ordinal++) {
    writeLeaf(root, ordinal);
    expect(root.value).toBeDefined();
  }
  disarmEngineProbe();
  // A WeakRef target stays alive until the job that created or read it ends.
  await new Promise((resolve) => setTimeout(resolve, 0));
  collectGarbage();
  expect(journals).toHaveLength(198);
  expect(
    journals
      .filter(({ part }) => part.deref() !== undefined)
      .map(({ solve }) => solve),
  ).toEqual([]);
  // The control: the committed state holds the last Solve's readings, so the collection is not blind.
  expect(lastReadings?.deref()).toBeDefined();
  expect(root.value).toBeDefined();
});
