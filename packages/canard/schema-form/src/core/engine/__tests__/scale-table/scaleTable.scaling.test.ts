import { expect, it } from 'vitest';

import './fixtures/counts/countCommitWork';
import './fixtures/counts/countDeliveryWork';
import './fixtures/counts/countGraphWork';
import './fixtures/counts/countProjectionWork';
import './fixtures/counts/countPublicationWork';
import './fixtures/counts/countScheduleWork';
import './fixtures/counts/countSolverWork';
import { measureScenario } from './fixtures/measureScenario';
import { scaleWidths } from './fixtures/scaleWidths';
import { scenarios } from './fixtures/scenarios/scenarios';

/** Sizes used by the normal unit project and its bounded PR profile. */
const sizes =
  process.env.SCHEMA_FORM_TEST_PROFILE === 'pr' ? [64, 256] : scaleWidths;

it('reproduces all completed work counts for loop-discovery', () => {
  const measured = sizes.map((size) => {
    const [first, second] = [1, 2].map(() =>
      measureScenario(scenarios['loop-discovery'](size)),
    );
    if (first === 'over the time cap') throw new Error(first);
    expect(second, `size ${size}`).toEqual(first);
    return first;
  });
  const visits = measured.map(({ loopBindingVisits }) => loopBindingVisits);
  expect(visits).toEqual(visits.map(() => visits[0]));
  expect(measured.map(({ projectionRepairs }) => projectionRepairs)).toEqual(
    sizes.map(() => 5),
  );
}, 600_000);
