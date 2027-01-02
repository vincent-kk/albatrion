import { beforeAll, describe, expect, it } from 'vitest';

import { divideForms } from '@/schema-form/core/engine/__tests__/fixtures/divideForms';
import { readBoundaryAnswers } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';
import { takeTableShare } from '@/schema-form/core/engine/__tests__/fixtures/takeTableShare';

import { listReportingCalls } from './fixtures/listReportingCalls';
import { stopForms } from './fixtures/stopForms';
import { countCalculationCalls } from './fixtures/stopInputs';

/** How many forms a part has whose inputs run up to a limit: far fewer than others take. */
const ENDLESS_PART = 20;

beforeAll(countCalculationCalls, 60_000);

describe('a form whose input exceeds a limit', () => {
  const { parts, names, judged } = divideForms(
    // Only the forms at the edges of the rules have inputs that do not settle.
    takeTableShare(readBoundaryAnswers().filter(({ discarded }) => discarded)),
    ENDLESS_PART,
  );
  const total = { forms: 0 };

  it.each(parts)(
    'holds nothing of an input that stops while it reports that, from %s on',
    (_first, part) => {
      const { different, forms, endless, chosen, stops, reporting } = stopForms(
        part,
        listReportingCalls,
      );
      total.forms += forms;
      expect(different).toEqual([]);
      expect(stops).toBe(chosen);
      expect(reporting).toBe(endless);
    },
  );

  /** Counted by the tests above, so it holds only when all of them run. */
  it('opens and is stopped once, whichever it is', () => {
    expect(judged).toEqual(names);
    expect(total).toEqual({ forms: names.length });
  });
});
