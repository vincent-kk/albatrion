import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { ValidationMode } from '@/schema-form/core/engine';
import {
  type ArrayNode,
  type FieldNode,
  applyFieldNodeFormErrors,
  readFieldNodeRevealBaseline,
} from '@/schema-form/core/surface';

/**
 * A row that crosses the end of a tuple and a field whose type changes are the same field as before, so their errors and
 * their state go on. The measure is a list without a tuple, whose rows keep their nodes.
 */

type Schema = Parameters<typeof nodeFromJSONSchema>[0]['jsonSchema'];
type Step = (root: FieldNode) => unknown;

const number = { type: 'number' };
const R = {
  type: 'object',
  properties: {
    v: { type: 'number', minimum: 0 },
    l: { type: 'array', items: number },
  },
};
const LISTS = {
  'one place': { prefixItems: [R], items: R },
  'two places': { prefixItems: [R, R], items: R },
  'one place by a reference': {
    prefixItems: [{ $ref: '#/$defs/R' }],
    items: { $ref: '#/$defs/R' },
  },
} as const;
const ROWS = [
  { v: -1, l: [1, 2] },
  { v: -2, l: [3] },
  { v: -3, l: [] },
];

const openList = (list: object) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { rows: { type: 'array', ...list } },
      $defs: { R },
    } as Schema,
    defaultValue: { rows: ROWS },
    validator: createTestValidator(),
    validationMode: ValidationMode.OnRequest,
    deferMountValidation: true,
  }) as unknown as FieldNode;

/** What an error says; its schema location differs by how the list is written. */
const read = (issues: readonly { dataPath: string; message?: string }[]) =>
  issues.map(({ dataPath, message }) => dataPath + ' ' + message);
/** What a user and the host see of the errors and the state of every field, by address. */
const show = (root: FieldNode) => {
  const fields: Record<string, unknown> = {};
  const pending = [root];
  for (const node of pending) {
    fields[node.path] = {
      errors: read(node.errors),
      unbound: read(node.unboundErrors),
      state: node.state,
      history: readFieldNodeRevealBaseline(node)?.entries.map(({ state }) => state),
    };
    pending.push(...(node.children ?? []));
  }
  return { fields, form: read(root.globalErrors), state: root.globalState };
};

const issue = (dataPath: string, message = 'X') => ({ dataPath, message });
const rows = (root: FieldNode) => root.find('/rows') as ArrayNode;
const remove = (index: number): Step => (root) => rows(root).remove(index);
const insert =
  (index: number): Step =>
  (root) =>
    rows(root).insert(index, { v: 9, l: [9] });
const mark =
  (path: string, message?: string): Step =>
  (root) => {
    root.find(path)!.setExternalErrors([issue(path, message)]);
    root.find(path)!.setState({ touched: true, edited: true });
  };
const clear =
  (path: string): Step =>
  (root) =>
    root.find(path)!.clearExternalErrors();
const give =
  (...errors: { dataPath: string; message: string }[]): Step =>
  (root) =>
    applyFieldNodeFormErrors(root, errors, [], 'write');
const validate: Step = (root) => root.validate();

const HISTORIES: Record<string, Step[]> = {
  'a marked field moves into the tuple': [mark('/rows/1/v'), mark('/rows/2/v'), remove(0), remove(0)],
  'a marked field moves out of the tuple': [mark('/rows/0/v'), insert(0), insert(0)],
  'a marked row, a list in it and a row of that list move': [
    mark('/rows/1'),
    mark('/rows/1/l'),
    mark('/rows/1/l/0'),
    remove(0),
    insert(0),
  ],
  'a field lets its error go after its row moved': [
    mark('/rows/1/v'),
    mark('/rows/2/v'),
    remove(0),
    clear('/rows/0/v'),
  ],
  'a field gets another error and more state after its row moved': [
    mark('/rows/1/v'),
    remove(0),
    mark('/rows/0/v', 'Y'),
    (root) => root.find('/rows/0/v')!.setState({ touched: false, dirty: true }),
  ],
  'a marked row that moved is removed': [mark('/rows/1/v'), remove(0), remove(0)],
  'errors of the form are given anew after the rows moved': [
    give(issue('/rows/1/v'), issue('/rows/2/l'), issue('/rows/1/none')),
    remove(0),
    give(issue('/rows/1/l', 'Y')),
  ],
  'the list is reset after its rows moved': [
    mark('/rows/1/v'),
    remove(0),
    (root) => rows(root).resetSubtree(),
  ],
  'the errors of a validation move with their rows': [validate, remove(0), insert(0), mark('/rows/1/v')],
  'the list is written whole after its rows moved': [
    mark('/rows/1/v'),
    remove(0),
    (root) => rows(root).setValue([{ v: 1 }]),
  ],
};

describe.each(Object.entries(LISTS))('beside a list without a tuple, %s', (_, list) => {
  it.each(Object.keys(HISTORIES))('shows the same where %s', async (name) => {
    const steps = HISTORIES[name];
    const [plain, tuple] = [openList({ items: R }), openList(list)];
    for (const step of steps) {
      await step(plain);
      await step(tuple);
      expect(show(tuple)).toEqual(show(plain));
    }
    if (steps.includes(validate)) return;
    const [joinedPlain, joinedTuple] = [openList({ items: R }), openList(list)];
    for (const root of [joinedPlain, joinedTuple])
      root.batch(() => {
        for (const step of steps) step(root);
      });
    expect(show(joinedTuple)).toEqual(show(joinedPlain));
  });
});
