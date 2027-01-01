import { expect, it } from 'vitest';

import { playForm } from './fixtures/playForm';

// CONTROLS-077: the fragment contributes to p. Any flag inherited by a child follows the ordinary parent rule.
it.each([
  ['readOnly', true], ['readOnly', 'true'],
  ['disabled', true], ['disabled', 'true'],
  ['visible', false], ['visible', 'false'],
] as const)('sets %s = %j on the host with both base and fragment children', (key, value) => {
  const number = { type: 'number' };
  const fragment = { properties: { x: number }, controls: { active: '/s === 1' } };
  const field = { type: 'object', properties: { a: number } };
  const observe = (p: object) => {
    const states: unknown[] = [];
    const result = playForm({
      name: 'host and children',
      schema: { type: 'object', properties: { s: number, p } },
      initial: { s: 1, p: { a: 2, x: 3 } },
      steps: [{ set: ['s', 0] }, { set: ['s', 1] }],
    }, undefined, (root) => {
      states.push(['/p', '/p/a', '/p/x'].map((path) => {
        const node = root.find(path);
        return node && [node.isReadOnly, node.isDisabled, node.isVisible];
      }));
    });
    if (typeof result === 'string') throw new Error(result);
    expect(result.map(({ failure }) => failure)).toEqual([undefined, undefined, undefined]);
    return states;
  };
  const actual = observe({
    ...field, allOf: [{ ...fragment, controls: { ...fragment.controls, [key]: value } }],
  });
  const expected = observe({
    ...field, controls: { [key]: key === 'visible' ? '/s !== 1' : '/s === 1' }, allOf: [fragment],
  });
  expect(actual).toEqual(expected);
  const locked = [key === 'readOnly', key === 'disabled', key !== 'visible'];
  expect(actual).toMatchObject([
    [locked, expect.any(Array), expect.any(Array)],
    [[false, false, true], expect.any(Array), null],
    [locked, expect.any(Array), expect.any(Array)],
  ]);
});
