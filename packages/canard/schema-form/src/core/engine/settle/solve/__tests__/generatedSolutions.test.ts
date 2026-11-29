import { expect, it } from 'vitest';

import { annotateGeneratedSchema } from '../../../__tests__/step-reference/front-end-parity/annotateGeneratedSchema';
import { generateForm } from '../../../__tests__/step-reference/generateForm';
import { step } from '../../../__tests__/step-reference/step';
import type { State } from '../../../__tests__/step-reference/types';
import { expectReferenceState } from './reference/expectReferenceState';
import { prepareReferenceLoad } from './reference/prepareReferenceLoad';

/** Every fixed range of seeds used by the reference's generator. */
const starts = [
  0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320,
  340, 360,
];

it.each(starts)(
  'compares three source states from seeds beginning at %i',
  (start) => {
    let comparisons = 0;
    for (let seed = start; seed < start + 20; seed++) {
      const form = generateForm(seed);
      const schema = annotateGeneratedSchema(form.schema);
      let state: State | undefined;
      for (const [index, { operation }] of form.operations
        .slice(0, 3)
        .entries()) {
        const isLoad =
          index === 0 && 'kind' in operation && operation.kind === 'load';
        const loaded = isLoad
          ? prepareReferenceLoad(schema, operation)
          : undefined;
        state = step(schema, state, operation).state;
        expectReferenceState(
          schema,
          loaded ?? state,
          `seed ${seed} operation ${index}`,
          undefined,
          isLoad,
        );
        comparisons++;
      }
    }
    expect(comparisons).toBe(60);
  },
);
