import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../dispatch';

it('publishes only existing opaque entries in a branch’s extras', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      array: { type: 'array', prefixItems: [{ type: 'number' }] },
      object: { type: 'object', properties: { a: { type: 'number' } } },
    },
  });
  dispatchMount(root, { array: [1], object: { a: 2 } });
  const { array, object } = root.__childrenByName__ ?? {};
  if (!array || !object) throw Error('Expected both branch records');
  expect(array.extras).toBeUndefined();
  expect(object.extras).toBeUndefined();
  dispatchSetValue(array, [1, 'opaque']);
  dispatchSetValue(object, { a: 2, opaque: 3 });
  expect(array.extras).toEqual(['opaque']);
  expect(object.extras).toEqual({ opaque: 3 });
  dispatchSetValue(array, [1]);
  dispatchSetValue(object, { a: 2 });
  expect(array.extras).toBeUndefined();
  expect(object.extras).toBeUndefined();
});
