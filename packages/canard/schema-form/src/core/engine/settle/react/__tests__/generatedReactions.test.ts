import { afterAll, expect, it } from 'vitest';

import { generateCorpus } from '../../../__tests__/differential-probe/corpus/generateCorpus';
import { outsideReferenceRegistry } from '../../../__tests__/differential-probe/differenceRegistry';
import { OutsideReferenceError } from '../../../__tests__/step-reference/OutsideReferenceError';
import { generateForm } from '../../../__tests__/step-reference/generateForm';
import type { State } from '../../../__tests__/step-reference/types';
import { comparisonStats } from './fixtures/comparisonStats';
import { type Feature, formCoverage } from './fixtures/formCoverage';
import { generateReactionForm } from './fixtures/generateReactionForm';
import './fixtures/observeReference';
import { playProbeForm } from './fixtures/playProbeForm';

/** Reference entry loaded with the observation hooks already installed. */
const { step } = await import('../../../__tests__/step-reference/step');

/** Per-form coverage across the selected seeds and the canonical probe corpus. */
const featureCounts = new Map<Feature, number>();
/** Number of forms completed across all generated and probe comparisons. */
let formCount = 0;
/** Number of equally sized seed ranges, each fitting a separate verification case. */
const ranges = [0, 50, 100, 150, 200, 250, 300, 340] as const;

it.each(ranges)('matches reaction boundaries from seed %i', (first) => {
  const priorDecisions = comparisonStats.defaultDecisions;
  const count = first < 300 ? 50 : 40;
  for (let seed = first; seed < first + count; seed++) {
    const form = generateForm(seed);
    expect(form.operations.length).toBeGreaterThanOrEqual(3);
    let state: State | undefined;
    for (const { operation } of form.operations)
      state = step(form.schema, state, operation).state;
    recordForm();
  }
  expect(comparisonStats.defaultDecisions).toBeGreaterThan(priorDecisions);
});

it('matches reaction boundaries of the differential probe corpus', () => {
  const outside: Record<string, string> = {};
  for (const form of generateCorpus(false)) {
    try {
      playProbeForm(form, step);
      recordForm();
    } catch (error) {
      if (!(error instanceof OutsideReferenceError)) throw error;
      outside[form.name] = error.keyword;
    }
  }
  expect(outside).toEqual(outsideReferenceRegistry);
});

it('matches generated defaults that activate a condition and handlers that throw or omit entries', () => {
  for (let seed = 0; seed < 12; seed++) {
    const form = generateReactionForm(seed);
    let state: State | undefined;
    for (const { operation } of form.operations) {
      const result = step(form.schema, state, operation);
      if (
        !('kind' in operation) &&
        operation.path === '/sensor' &&
        operation.value === 'fail'
      )
        expect(
          result.failures?.map(({ path, kind }) => [path, kind]) ?? [],
          'Expected a sensor failure in seed ' + seed,
        ).toContainEqual(['/sensor', 'inject']);
      state = result.state;
    }
    expect(formCoverage.features.has('defaults opening a condition')).toBe(
      true,
    );
    expect(formCoverage.features.has('throwing handlers')).toBe(true);
    expect(formCoverage.features.has('undefined entries')).toBe(true);
    recordForm();
  }
});

afterAll(() => {
  process.stdout.write(
    JSON.stringify({
      formCount,
      ...comparisonStats,
      features: Object.fromEntries(featureCounts),
    }) + '\n',
  );
});

/** Aggregate the completed form's distinct witnesses and start the next form with no witnesses. */
function recordForm(): void {
  formCount++;
  for (const feature of formCoverage.features)
    featureCounts.set(feature, (featureCounts.get(feature) ?? 0) + 1);
  formCoverage.features.clear();
  formCoverage.pending = undefined;
}
