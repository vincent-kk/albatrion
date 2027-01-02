import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormWarningCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../../../../../foundations/types/jsonSchema';

/** `/value` is an array while `/numeric` is true and an object while it is not; `/phase` opens the array for two waves. */
const SCHEMA: AuthoredSchema = {
  type: 'object',
  properties: {
    numeric: { type: 'boolean' },
    phase: {
      type: 'number',
      controls: {
        inject: (value: unknown) => {
          if (value === 1) return { '/numeric': true, '/phase': 2 };
          if (value === 2) return { '/value/0': 7, '/phase': 3 };
          return value === 3 ? { '/numeric': false } : {};
        },
      },
    },
  },
  allOf: [
    {
      controls: { active: '!./numeric' },
      properties: {
        value: { type: 'object', properties: { '0': { type: 'string' } } },
      },
    },
    {
      controls: { active: './numeric' },
      properties: { value: { type: 'array', items: { type: 'number' } } },
    },
  ],
};

it('keeps an array the selected object cannot read, says so once, and shows it when the array returns', () => {
  const { root, reports, thrownErrors } = startSceneRun(
    { schema: SCHEMA },
    { numeric: true, value: [4], phase: 0 },
  );
  expect(reports).toEqual([]);

  root.find('/numeric')!.setValue(false);
  expect(root.outputValue).toEqual({ numeric: false, phase: 0 });
  expect(root.find('/value')!.isMisfit).toBe(true);
  const warning = {
    level: 'warning',
    code: FormWarningCode.Misfit,
    details: { path: '/value' },
  };
  expect(reports).toMatchObject([warning]);

  // The row that shows for two waves arrives with its 4, which the rule cannot replace in this input.
  root.find('/phase')!.setValue(1);
  expect(root.outputValue).toEqual({ numeric: false, phase: 3 });

  root.find('/numeric')!.setValue(true);
  expect(root.outputValue).toEqual({ numeric: true, phase: 3, value: [4] });
  expect(root.find('/value')!.isMisfit).toBe(false);
  expect(root.find('/value/0')!.value).toBe(4);
  expect(reports).toMatchObject([warning]);
  expect(thrownErrors).toEqual([]);
});
