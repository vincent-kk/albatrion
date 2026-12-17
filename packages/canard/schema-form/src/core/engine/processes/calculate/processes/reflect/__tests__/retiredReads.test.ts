import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchRemove } from '../../../../dispatch';
import { readFieldNodeDefaultValue } from '../utils/readings/readFieldNodeDefaultValue';
import { readFieldNodeInactiveValues } from '../utils/readings/readFieldNodeInactiveValues';

it('answers the reads of a removed item a caller still holds from the commit before its retirement', () => {
  const { root } = createDispatchTree(
    {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              kind: { type: 'string' },
              extra: {
                type: 'string',
                controls: { active: '../kind === "on"' },
              },
            },
          },
        },
      },
    },
    {
      rows: [
        { kind: 'off', extra: 'first' },
        { kind: 'off', extra: 'second' },
      ],
    },
  );
  dispatchMount(root);
  const rows = root.__childrenByName__?.rows;
  const removed = rows?.children?.[0];
  if (!rows || !removed) throw Error('Expected two loaded items');
  const kind = removed.__childrenByName__?.kind;
  if (!kind) throw Error('Expected a live kind field');
  const before = {
    value: removed.__value__,
    defaultValue: readFieldNodeDefaultValue(removed),
    inactiveValues: readFieldNodeInactiveValues(removed),
    kind: kind.__value__,
    kindDefault: readFieldNodeDefaultValue(kind),
  };
  expect(before.inactiveValues).toEqual([
    { path: '/rows/0/extra', value: 'first' },
  ]);
  dispatchRemove(rows, 0);
  const successor = rows.children?.[0];
  expect(removed.isDetached).toBe(true);
  expect(successor && readFieldNodeInactiveValues(successor)).toEqual([
    { path: '/rows/0/extra', value: 'second' },
  ]);
  expect({
    value: removed.__value__,
    defaultValue: readFieldNodeDefaultValue(removed),
    inactiveValues: readFieldNodeInactiveValues(removed),
    kind: kind.__value__,
    kindDefault: readFieldNodeDefaultValue(kind),
  }).toEqual(before);
});
