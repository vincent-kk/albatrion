import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';

import { buildGrowth } from './fixtures/buildGrowth';
import './fixtures/counts/countCommitWork';
import './fixtures/counts/countDeliveryWork';
import './fixtures/counts/countGraphWork';
import './fixtures/counts/countProjectionWork';
import './fixtures/counts/countPublicationWork';
import './fixtures/counts/countScheduleWork';
import './fixtures/counts/countSolverWork';
import type { WorkCounts } from './fixtures/counts/counts';
import { workNotes } from './fixtures/counts/workNotes';
import { measureScenario } from './fixtures/measureScenario';
import { requireNode } from './fixtures/scenarios/requireNode';
import { scenarios } from './fixtures/scenarios/scenarios';
import { scaleWidths } from './fixtures/scaleWidths';

/** Sizes used by the normal unit project and its bounded PR profile. */
const sizes =
  process.env.SCHEMA_FORM_TEST_PROFILE === 'pr'
    ? [64, 256]
    : scaleWidths;

/** Completed pairs and size caps are recorded independently of each other. */
type Cell =
  | { size: number; counts: WorkCounts }
  | {
      size: number;
      status: 'over the time cap' | 'not attempted after time cap';
      largestCompletedSize: number | null;
    };

/** Final tables keyed by operation for machine-readable export. */
const tables: Record<
  string,
  { description: string; cells: Cell[]; growth: ReturnType<typeof buildGrowth> }
> = {};

for (const [name, createScenario] of Object.entries(scenarios)) {
  it(`reproduces all completed work counts for ${name}`, () => {
    const cells: Cell[] = [];
    const completed: { size: number; counts: WorkCounts }[] = [];
    let hasCapped = false;
    let description = '';
    for (const size of sizes) {
      const largestCompletedSize = completed.at(-1)?.size ?? null;
      if (hasCapped) {
        cells.push({
          size,
          status: 'not attempted after time cap',
          largestCompletedSize,
        });
        continue;
      }
      const scenario = createScenario(size);
      description ||= scenario.description;
      const first = measureScenario(scenario);
      const second =
        first === 'over the time cap'
          ? first
          : measureScenario(createScenario(size));
      if (first === 'over the time cap' || second === 'over the time cap') {
        cells.push({ size, status: 'over the time cap', largestCompletedSize });
        hasCapped = true;
        continue;
      }
      expect(second, `${name} at size ${size}`).toEqual(first);
      const cell = { size, counts: first };
      completed.push(cell);
      cells.push(cell);
    }
    if (name === 'loop-discovery') {
      const visits = completed.map(({ counts }) => counts.loopBindingVisits);
      expect(visits).toHaveLength(sizes.length);
      expect(visits).toEqual(visits.map(() => visits[0]));
      expect(completed.map(({ counts }) => counts.projectionRepairs)).toEqual(
        sizes.map(() => 5),
      );
    }
    tables[name] = { description, cells, growth: buildGrowth(completed) };
  }, 600_000);
}

afterAll(() => {
  const output = process.env.SCHEMA_FORM_SCALE_TABLE;
  if (output)
    writeFileSync(
      output,
      `${JSON.stringify({ sizes, notes: workNotes, scenarios: tables }, null, 2)}\n`,
    );
});

it('counts the work of one changed record and one subscriber by hand', () => {
  let evaluations = 0;
  let deliveries = 0;
  const observed = measureScenario({
    description:
      'One changed root and one subscriber calibrate the counter boundaries.',
    schema: { type: 'number', controls: { visible: '@.probe()' } },
    initialValue: 0,
    context: { probe: () => (++evaluations, true) },
    prepare(root, _engine, listener) {
      evaluations = 0;
      root.subscribe(() => {
        deliveries++;
        listener();
      });
      return () => root.setValue(1);
    },
  });
  expect(observed).toEqual({
    solves: 1,
    discoveryLayouts: 1,
    maxDiscoveryLayoutsPerSolve: 1,
    solvedViewFieldVisits: 1,
    maxSolvedViewFieldVisitsPerSolve: 1,
    componentsEvaluated: 0,
    componentsSubstituted: 0,
    componentEntriesVisited: 0,
    maxComponentEntriesVisitedPerSolve: 0,
    maxProjectedNodesVisitedPerSolve: 1,
    projectedNodesVisited: 1,
    registersChanged: 0,
    maxFieldsBoundPerSolve: 1,
    unreachedRestarts: 0,
    liveCertificates: 0,
    loopBindingVisits: 0,
    equationEvaluations: evaluations,
    sourceLookups: 1,
    wholeRootReprojections: 0,
    projectionRepairs: 0,
    coldProjectionBindings: 1,
    projectionKeysCopied: 0,
    observedRootVersions: 0,
    dependencyPairTests: 0,
    graphRowsVisited: 0,
    equationsEnumerated: 0,
    dependencyRegistrations: 0,
    dependencyWriterLookups: 0,
    publicationIndexVisits: 1,
    publicationFieldVisits: 1,
    orderRankWalks: 2,
    draftRankWalks: 0,
    shiftedOccurrenceWrites: 0,
    sequenceNodeBuilds: 0,
    // The root's visible control is the one affected flag; its winner's position orders the replay.
    contributorPositionReads: 1,
    droppedHandleReads: 0,
    publicationVisits: 2,
    // The selected slot directory supplies unchanged lifetimes without reading their commit rows.
    commitRecordVisits: 3,
    deliveryQueueVisits: 1,
    deliveryPendingVisits: 1,
    deliverySiblingVisits: 0,
    deliveries,
  });
  expect(evaluations).toBe(1);
  expect(deliveries).toBe(1);
});

it('counts the delivery scan of two matching watchers among four siblings by hand', () => {
  const watcher = {
    type: 'number',
    controls: { watch: ['../anchor'] },
  } as const;
  const observed = measureScenario({
    description:
      'Two matching watchers order against an anchor and one idle sibling.',
    schema: {
      type: 'object',
      properties: {
        anchor: { type: 'number' },
        first: watcher,
        second: watcher,
        idle: { type: 'number' },
      },
    },
    initialValue: { anchor: 0, first: 0, second: 0, idle: 0 },
    prepare(root, _engine, listener) {
      requireNode(root, '/first').subscribe(listener);
      requireNode(root, '/second').subscribe(listener);
      requireNode(root, '/idle').subscribe(listener);
      const anchor = requireNode(root, '/anchor');
      return () => anchor.setValue(1);
    },
  });
  expect(observed).toMatchObject({
    deliveryQueueVisits: 4,
    // Active subscription payloads also queue the root and changed anchor.
    deliveryPendingVisits: 4,
    deliverySiblingVisits: 4,
    deliveries: 2,
  });
});

it('bounds cold bindings and source reads when only a deep leaf is reached', () => {
  const measured = [64, 256, 1_024].map((size) =>
    measureScenario(scenarios['leaf-write'](size)),
  );
  const counts = measured.map((entry) => {
    if (entry === 'over the time cap') throw new Error(entry);
    return [entry.coldProjectionBindings, entry.sourceLookups];
  });
  expect(counts[1]).toEqual(counts[0]);
  expect(counts[2]).toEqual(counts[0]);
  for (const [bindings, reads] of counts) {
    expect(bindings).toBeLessThanOrEqual(16);
    expect(reads).toBeLessThanOrEqual(16);
  }
});

it('walks a prior publication rank only for each published record and each reached child layout in a subtree reset', () => {
  // The reset reaches the 16 scope leaves, the scope and the root; only the scope and the root have a child layout.
  const invalidatedRecords = 17;
  const reachedChildLayouts = 2;
  for (const size of [64, 256]) {
    const counts = measureScenario(scenarios['subtree-reset'](size));
    if (counts === 'over the time cap') throw new Error(counts);
    expect(counts.orderRankWalks, `subtree-reset at size ${size}`).toBeLessThanOrEqual(
      counts.publicationFieldVisits + invalidatedRecords + reachedChildLayouts,
    );
  }
});

it('resolves draft ranks from the predecessor cursor except where the traversal leaves predecessor order', () => {
  // A draft walk happens only for a lifetime born in this Solve and for a rank resolved neither
  // at the cursor nor at the look-ahead, which is where the traversal leaves predecessor order
  // (at most entering and leaving the one reached run); neither scenario reads another slot.
  const bounds = { 'subtree-reset': 0 + 2 + 0, 'array-front-insert': 1 + 2 + 0 } as const;
  for (const [name, bound] of Object.entries(bounds))
    for (const size of [64, 256]) {
      const counts = measureScenario(scenarios[name as keyof typeof bounds](size));
      if (counts === 'over the time cap') throw new Error(counts);
      expect(counts.draftRankWalks, `${name} at size ${size}`).toBeLessThanOrEqual(bound);
    }
});

it('answers lifetimes born in the Solve from the predecessor instance bound without a draft walk', () => {
  // Every loaded record is born, so only a departure from predecessor order may walk
  // (at most entering and leaving the one reached run).
  for (const size of [64, 256]) {
    const counts = measureScenario(scenarios.load(size));
    if (counts === 'over the time cap') throw new Error(counts);
    expect(counts.draftRankWalks, `load at size ${size}`).toBeLessThanOrEqual(2);
  }
});

it('retains the edgeless relation and evaluates only the reached formula after a leaf write', () => {
  const counts = measureScenario(scenarios['leaf-write'](64));
  expect(counts).toMatchObject({
    componentsEvaluated: 1,
    equationEvaluations: 1,
    dependencyRegistrations: 0,
    dependencyWriterLookups: 0,
  });
});

it('retains the relation for a leaf write without visiting graph or occurrence rows', () => {
  for (const size of sizes) {
    const counts = measureScenario(scenarios['leaf-write'](size));
    expect(counts).toMatchObject({
      componentsEvaluated: 1,
      equationEvaluations: 1,
      dependencyRegistrations: 0,
      dependencyWriterLookups: 0,
      graphRowsVisited: 0,
      equationsEnumerated: 0,
    });
  }
});
