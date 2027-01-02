import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
/** More than a call takes as arguments, and far below the number of fields a form may have. */
const values = Array.from({ length: 130_000 }, (_, index) => index);
const list = (items: object) => ({ type: 'array', items });
const form = (rows: object) =>
  ({
    type: 'object',
    properties: {
      mode: number,
      leave: { ...number, controls: { active: '../mode === 0' } },
      slots: { type: 'array' },
    },
    allOf: [
      { controls: { active: '/mode === 2' }, properties: { slots: rows } },
    ],
  }) as AuthoredSchema;

// Lean needs longer than its time limit for a list of this size; it gives these results for three rows.
it('keeps a list of objects written as another field leaves', () => {
  const rows = list({ type: 'object', properties: { v: number } });
  const written = values.map((v) => ({ v }));
  const { outputs } = replayInputs(form(rows), { mode: 0, slots: [] }, [
    { merge: { mode: 1, slots: written } },
  ]);
  expect(outputs.at(-1)).toEqual({ mode: 1, slots: written });
}, 120_000);
