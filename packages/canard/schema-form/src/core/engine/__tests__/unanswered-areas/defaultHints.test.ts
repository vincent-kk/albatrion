import { expect, it } from 'vitest';

import { playForm } from './fixtures/playForm';

const number = { type: 'number' };
const $defs = { D: number };

/** Load an empty form with `x` and read the filled value and the default hints its input receives. */
const loadDefault = (x: Record<string, unknown>, piece?: Record<string, unknown>) => {
  let seen: unknown;
  const result = playForm(
    {
      name: 'default hint',
      schema: {
        type: 'object',
        $defs,
        properties: { x },
        ...(piece && { allOf: [{ properties: { x: piece } }] }),
      },
      initial: {},
      steps: [],
    },
    undefined,
    (root) => {
      const { value, jsonSchema } = root.find('/x')!;
      const { controls, default: standard } = jsonSchema as Record<string, any>;
      seen = { value, control: controls?.default, standard };
    },
  );
  if (typeof result === 'string') throw new Error(result);
  return seen;
};

it('tells an input only the default that fills when a piece outranks controls.default', () => {
  const filled = { value: 6, control: undefined, standard: 6 };
  expect(
    loadDefault({ ...number, controls: { default: 2 } }, { default: 6 }),
  ).toEqual(filled);
  expect(
    loadDefault({ $ref: '#/$defs/D', controls: { default: 2 } }, { default: 6 }),
  ).toEqual(filled);
  expect(
    loadDefault({ ...number, controls: { default: 2 }, allOf: [{ default: 6 }] }),
  ).toEqual(filled);
});

it('keeps controls.default where it is the default that fills', () => {
  expect(
    loadDefault({ ...number, default: 6 }, { controls: { default: 2 } }),
  ).toMatchObject({ value: 2, control: 2 });
  expect(
    loadDefault({ ...number, controls: { default: 2 } }, { default: 6, controls: { default: 8 } }),
  ).toMatchObject({ value: 8, control: 8 });
  expect(
    loadDefault({ ...number, controls: { default: 2 } }, { default: undefined }),
  ).toMatchObject({ value: 2, control: 2 });
});
