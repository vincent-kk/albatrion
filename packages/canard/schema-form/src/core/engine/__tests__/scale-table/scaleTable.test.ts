import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';

import './fixtures/counts/countCommitWork';
import './fixtures/counts/countDeliveryWork';
import './fixtures/counts/countGraphWork';
import './fixtures/counts/countProjectionWork';
import './fixtures/counts/countPublicationWork';
import './fixtures/counts/countScheduleWork';
import './fixtures/counts/countSolverWork';
import { workNotes } from './fixtures/counts/workNotes';
import { measureScenario } from './fixtures/measureScenario';
import { requireNode } from './fixtures/scenarios/requireNode';
import { sizes, tables } from './fixtures/scaleTable.setup';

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
    // D140: the root write reaches the root flag's read of its field's liveness and selection;
    // the component is visited and its result reused, so no call.
    componentsEvaluated: 1,
    componentsSubstituted: 0,
    componentEntriesVisited: 1,
    maxComponentEntriesVisitedPerSolve: 1,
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
    publicationVisits: 2,
    // The selected slot directory supplies unchanged lifetimes without reading their commit rows.
    commitRecordVisits: 3,
    deliveryQueueVisits: 1,
    deliveryPendingVisits: 1,
    deliverySiblingVisits: 0,
    deliveries,
  });
  // Under decisions.md "Flags are computed only when what they read changed": the flag
  // reads only the context, so the write calls it zero times (the reference interpreter: 0).
  expect(evaluations).toBe(0);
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
