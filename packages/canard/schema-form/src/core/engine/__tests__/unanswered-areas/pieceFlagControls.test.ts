import { expect, it } from 'vitest';

import { playForm } from './fixtures/playForm';

const number = { type: 'number' };
const locks = { visible: false, readOnly: true, disabled: true };

it.each(['allOf', 'oneOf'])('binds boolean and expression flags alike on a selected %s piece', (keyword) => {
  const gated = (controls: object) => ({
    ...number,
    [keyword]: [{ ...number, controls: { ...controls, active: '/s === 1' } }],
  });
  const result = playForm({
    name: 'flag spelling',
    schema: {
      type: 'object',
      properties: {
        s: number,
        written: { ...number, controls: locks },
        plain: number,
        boolean: gated(locks),
        expression: gated({ visible: 'false', readOnly: 'true', disabled: 'true' }),
      },
    },
    initial: { s: 1 },
    steps: [{ set: ['s', 2] }, { set: ['s', 1] }],
  }, undefined, (root) => {
    const flags = (path: string) => {
      const field = root.find(path)!;
      return [field.isVisible, field.isReadOnly, field.isDisabled];
    };
    const expected = flags(root.find('/s')!.value === 1 ? '/written' : '/plain');
    expect(flags('/boolean')).toEqual(expected);
    expect(flags('/expression')).toEqual(expected);
  });
  if (typeof result === 'string') throw new Error(result);
  expect(result).toHaveLength(3);
});

it('keeps a host lock local when the child belongs to the field', () => {
  const result = playForm({
    name: 'local flags',
    schema: {
      type: 'object',
      properties: {
        f: {
          type: 'object',
          properties: { x: number },
          if: {},
          then: { controls: locks },
        },
      },
    },
    initial: { f: { x: 1 } },
    steps: [],
  }, undefined, (root) => {
    const host = root.find('/f')!;
    const child = root.find('/f/x')!;
    expect([host.isVisible, host.isReadOnly, host.isDisabled]).toEqual([false, true, true]);
    expect([child.isVisible, child.isReadOnly, child.isDisabled]).toEqual([true, false, false]);
  });
  if (typeof result === 'string') throw new Error(result);
  expect(result[0].output).toEqual({ f: { x: 1 } });
});
