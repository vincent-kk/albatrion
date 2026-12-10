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
import { scenarios } from './fixtures/scenarios/scenarios';
import { sizes, type Cell, tables } from './fixtures/scaleTable.setup';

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
