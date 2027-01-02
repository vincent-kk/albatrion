import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type ArrayNode,
  FieldNodeState,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core';

const EDITED = { [FieldNodeState.Edited]: true };
const jsonSchema = {
  type: 'object',
  properties: {
    rows: {
      type: 'array',
      items: { type: 'object', properties: { k: { type: 'number' } } },
    },
  },
} as const;

// A row that enters in a batch is counted once, when the batch ends.
it.each<[string, (rows: ArrayNode) => void, counted: object]>([
  [
    'sets the state of the row',
    (rows) => rows.children![0].setState(EDITED),
    EDITED,
  ],
  [
    'sets the state of the list with the row',
    (rows) => rows.children![0].setSubtreeState(EDITED),
    EDITED,
  ],
  [
    'removes the row again',
    (rows) => {
      rows.children![0].setState(EDITED);
      rows.remove(0);
    },
    {},
  ],
])(
  'forgets the state of a row that entered in a batch that %s',
  (_, act, counted) => {
    const root = nodeFromJSONSchema({ jsonSchema, defaultValue: { rows: [] } });
    const rows = root.find('/rows') as ArrayNode;
    root.batch(() => {
      rows.push({ k: 1 });
      act(rows);
    });
    expect(root.globalState).toEqual(counted);
    rows.clear();
    expect(root.globalState).toEqual({});
  },
);

it('shows the state of a row that entered in a batch at once, and counts each flag once', () => {
  const root = nodeFromJSONSchema({ jsonSchema, defaultValue: { rows: [] } });
  const rows = root.find('/rows') as ArrayNode;
  root.batch(() => {
    rows.push({ k: 1 });
    const row = rows.children![0];
    row.setState(EDITED);
    expect(root.globalState).toEqual(EDITED);
    row.setState({ [FieldNodeState.Edited]: false });
    expect(root.globalState).toEqual({});
    row.setState({ [FieldNodeState.Touched]: true });
  });
  expect(root.globalState).toEqual({ [FieldNodeState.Touched]: true });
  rows.clear();
  expect(root.globalState).toEqual({});
});

it('counts a state set before the form is mounted once', () => {
  const root = buildFieldNodeTree({ jsonSchema, defaultValue: { rows: [] } });
  root.setState(EDITED);
  mountFieldNode(root);
  expect(root.globalState).toEqual(EDITED);
  root.setState({ [FieldNodeState.Edited]: false });
  expect(root.globalState).toEqual({});
});
