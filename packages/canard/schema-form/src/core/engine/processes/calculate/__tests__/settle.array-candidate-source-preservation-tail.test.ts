import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import {
  dispatchInsert,
  dispatchMount,
  dispatchRemove,
  dispatchSetValue,
} from '../../dispatch';
import { createCandidateSourceRecord } from './fixtures/createCandidateSourceRecord';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { readFormState } from './fixtures/readFormState';

it('keeps the source of a field across type changes after its slot returns from an undeclared tail', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      kind: { type: 'string' },
      list: {
        type: 'array',
        prefixItems: [createCandidateSourceRecord('../../kind')],
      },
    },
  });
  dispatchMount(root, { kind: 'string', list: [{ v: 'live' }] });
  const list = getDispatchNode(root, 'list');
  const old = getDispatchNode(list, '0');
  dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
  dispatchSetValue(getDispatchNode(list, '0', 'v'), 37);
  dispatchSetValue(getDispatchNode(root, 'kind'), 'string');

  dispatchInsert(list, 0, {});
  expect(old.isDetached).toBe(true);
  expect(list.__outputValue__).toEqual([{}, { v: '37' }]);

  dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
  dispatchRemove(list, 0);
  expect(list.__outputValue__).toEqual([{ v: 37 }]);
  dispatchSetValue(getDispatchNode(root, 'kind'), 'string');
  expect(root.__outputValue__).toEqual({ kind: 'string', list: [{ v: '37' }] });
  expect(readFormState(root).loadSnapshot).toEqual({
    kind: 'string',
    list: [{ v: 'live' }],
  });
});
