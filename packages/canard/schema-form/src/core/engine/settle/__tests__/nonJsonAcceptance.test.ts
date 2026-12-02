import { expect, it } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../write';

it('stores a function at a typed field, and reads it inside a payload or at an undeclared key', () => {
  const callback = () => 'kept';
  const typed = createDispatchTree({ type: 'string' }).root;
  const terminal = createDispatchTree({
    type: 'object',
    options: { terminal: true },
  }).root;
  const branch = createDispatchTree({
    type: 'object',
    properties: { text: { type: 'string' } },
  }).root;

  dispatchMount(typed, 'old');
  dispatchMount(terminal, undefined);
  dispatchMount(branch, { text: 'old' });
  dispatchSetValue(typed, () => callback);
  dispatchSetValue(terminal, { callback });
  dispatchSetValue(branch, { text: callback, extra: callback });

  expect(Reflect.get(typed, 'source')).toBe(callback);
  expect(typed.__value__).toBeUndefined();
  expect(typed.__outputValue__).toBeUndefined();
  expect(Reflect.get(typed, 'isMisfit')).toBe(true);
  expect(terminal.__outputValue__).toEqual({ callback });
  expect(branch.__outputValue__).toEqual({ extra: callback });
  const text = branch.__childrenByName__?.text;
  if (!text) throw new Error('Expected the declared field');
  expect(Reflect.get(text, 'source')).toBe(callback);
  expect(Reflect.get(text, 'isMisfit')).toBe(true);
});
