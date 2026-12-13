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
import { scenarios } from './fixtures/scenarios/scenarios';
import { sizes, tables } from './fixtures/scaleTable.setup';

afterAll(() => {
  const output = process.env.SCHEMA_FORM_SCALE_TABLE;
  if (output)
    writeFileSync(
      output,
      `${JSON.stringify({ sizes, notes: workNotes, scenarios: tables }, null, 2)}\n`,
    );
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
