import { expect, it } from 'vitest';

import { playForm } from './unanswered-areas/fixtures/playForm';

const number = { type: 'number' };
const target = { ...number, default: 2 };
const local = { ...number, default: 3 };

/** Apply each item declaration only where its prefix or tail covers the same position. */
function pushThree(remote: object, atUse: object, item?: string) {
  const read = playForm({
    name: 'item setting order',
    schema: {
      type: 'object',
      $defs: { D: { type: 'array', ...remote } },
      properties: { p: { $ref: '#/$defs/D', ...atUse } },
    },
    initial: { p: [] },
    steps: Array.from({ length: 3 }, () => item === undefined
      ? { push: ['p'] as const }
      : { push: ['p', item] as const }),
  });
  if (typeof read === 'string') throw new Error(read);
  return read[3].output;
}

it.each([
  { remote: target, atUse: local, expected: 3 },
  { remote: { ...number, controls: { default: 2 } }, atUse: { ...number, controls: { default: 3 } }, expected: 3 },
  { remote: { type: 'object', properties: { m: target } }, atUse: { type: 'object', properties: { m: local } }, expected: { m: 3 } },
])('aligns a fixed position with the same item supplied by a tail for $remote', ({ remote, atUse, expected }) => {
  for (const prefixItems of [[], [atUse]]) {
    const result = pushThree({ prefixItems: [remote, remote] }, { prefixItems, items: atUse });
    expect(result).toEqual({ p: [expected, expected, expected] });
  }
});

it('takes the referring omission setting even after its first fixed item', () => {
  const remote = { type: 'string', options: { omitEmpty: true } };
  const atUse = { type: 'string', options: { omitEmpty: false } };
  for (const prefixItems of [[], [atUse]]) {
    const result = pushThree({ prefixItems: [remote, remote] }, { prefixItems, items: atUse }, '');
    expect(result).toEqual({ p: ['', '', ''] });
  }
});

it('starts the legacy additionalItems tail after its own prefix', () => {
  // The model accepts the equivalent prefixItems/items spelling.
  const result = pushThree(
    { items: [target, target], additionalItems: target },
    { items: [local], additionalItems: { ...number, default: 4 } },
  );
  expect(result).toEqual({ p: [3, 4, 4] });
});

it('ranks a piece above an own setting in either item spelling', () => {
  const remote = { ...target, allOf: [{ ...number, default: 7 }] };
  const atUse = { ...local, allOf: [{ ...number, default: 8 }] };
  expect(pushThree({ items: remote }, { prefixItems: [local, local], items: local }))
    .toEqual({ p: [7, 7, 7] });
  expect(pushThree({ prefixItems: [remote, remote] }, { items: atUse }))
    .toEqual({ p: [8, 8, 8] });
});

it('aligns both levels in an array of arrays', () => {
  const nested = { type: 'array', prefixItems: [target, target] };
  const result = playForm({
    name: 'nested item order',
    schema: {
      type: 'object',
      $defs: { D: { type: 'array', prefixItems: [nested, nested] } },
      properties: { p: { $ref: '#/$defs/D', items: { type: 'array', items: local } } },
    },
    initial: { p: [[null, null], [null, null]] },
    steps: [],
  });
  if (typeof result === 'string') throw new Error(result);
  expect(result[0].output).toEqual({ p: [[3, 3], [3, 3]] });
});
