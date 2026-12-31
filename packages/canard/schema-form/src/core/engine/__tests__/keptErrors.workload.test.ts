import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { ValidationMode } from '@/schema-form/core/engine/foundations/types/state';
import {
  type FieldNode,
  FieldNodeEventType,
  SetValueOption,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import { type ShownMessages, createPlaceLedger } from './fixtures/createPlaceLedger';
import { applyAndSettle } from './fixtures/model-answers/applyAndSettle';
import { createRandom } from './fixtures/createRandom';

const number = { type: 'number' };
const either = (properties: object) => ({ type: ['number', 'object'], properties });
const ITEMS = [1, { x: 1 }, { x: 2, z: 3 }];

/** Forms whose fields take values of several kinds and are always there, with the values to write at each field. */
interface WalkedForm {
  readonly properties: object;
  readonly values: Record<string, readonly unknown[]>;
  /** How many items of the list have a declaration; none in a form without one. */
  readonly declaredItems?: number;
}
const FORMS: Record<string, WalkedForm> = {
  'beside a sibling': {
    properties: { p: either({ x: number }), s: number },
    values: { p: ITEMS, s: [1, 2] },
  },
  'inside another one': {
    properties: { q: either({ p: either({ x: number }), y: number }) },
    values: { q: [1, { p: 1 }, { p: { x: 1 }, y: 2 }, { y: 1 }] },
  },
  'as items': {
    properties: { r: { type: 'array', items: either({ x: number }) }, s: number },
    values: { r: [[], [1], [{ x: 1 }, 2], [1, { x: 1 }, 3]], s: [1] },
    declaredItems: Infinity,
  },
  'as items of another declaration each': {
    properties: { r: { type: 'array', prefixItems: [number, either({})], items: either({ x: number }) } },
    values: { r: [[1], [1, { x: 1 }, { x: 2 }], [{ x: 1 }, 1, 2, { x: 3 }]] },
    declaredItems: Infinity,
  },
  'as items past the last declared one': {
    properties: { r: { type: 'array', prefixItems: [either({ x: number })] } },
    values: { r: [[1], [{ x: 1 }, { x: 2 }, 3], [1, 2]] },
    declaredItems: 1,
  },
  'in a list without fields': {
    properties: { r: { type: ['number', 'array'] }, s: number },
    values: { r: [1, [1, 2, 3], [{ x: 1 }, 2]], s: [1] },
  },
};
const WALKS = 60;
const INPUTS = 14;

/** List the address of every place that holds data. */
const listPlaces = (value: unknown, path = ''): string[] =>
  value === undefined
    ? []
    : [
        path,
        ...(value !== null && typeof value === 'object'
          ? Object.entries(value).flatMap(([name, below]) => listPlaces(below, path + '/' + name))
          : []),
      ];

/** Read what every node shows. */
const readShown = (root: FieldNode): { shown: ShownMessages; global: string[] } => {
  const shown: ShownMessages = {};
  const list = (issues: readonly { message?: string }[]) => issues.map(({ message }) => String(message)).sort();
  const visit = (node: FieldNode): void => {
    shown[node.path] = [list(node.errors), list(node.unboundErrors)];
    for (const child of node.children ?? []) visit(child as FieldNode);
  };
  visit(root);
  return { shown, global: list(root.globalErrors) };
};

/** Listen to every node: the addresses that hear of their errors, and those whose errors are others afterwards. */
const watchErrors = (root: FieldNode) => {
  const heard = new Set<FieldNode>();
  const before = new Map<FieldNode, readonly unknown[]>();
  const stops: (() => void)[] = [];
  const visit = (node: FieldNode): void => {
    before.set(node, node.errors);
    stops.push(node.subscribe(({ type }) => void (type & FieldNodeEventType.UpdateError && heard.add(node))));
    for (const child of node.children ?? []) visit(child as FieldNode);
  };
  visit(root);
  return () => {
    for (const stop of stops) stop();
    const live = [...before].filter(([node]) => root.find(node.path) === node);
    const isOther = (node: FieldNode, errors: readonly unknown[]) =>
      errors.length !== node.errors.length || errors.some((error, index) => error !== node.errors[index]);
    return {
      heard: live.filter(([node]) => heard.has(node)).map(([node]) => node.path),
      changed: live.filter(([node, errors]) => isOther(node, errors)).map(([node]) => node.path),
    };
  };
};

/** Apply random inputs, some of them in batches, and validations of parts to a form. Compare its errors with the ledger after each. */
const walk = async (name: string, seed: number): Promise<{ different: unknown[]; moved: number }> => {
  const { properties, values, declaredItems = 0 } = FORMS[name]!;
  const isDeclared = (path: string) => {
    const item = /^\/r\/(\d+)$/.exec(path);
    return item !== null && Number(item[1]) < declaredItems;
  };
  const { next, int, pick } = createRandom(seed);
  const ledger = createPlaceLedger();
  let verdict = new Map<string, string>();
  const root = buildFieldNodeTree({
    jsonSchema: { type: 'object', properties } as any,
    defaultValue: Object.fromEntries(Object.entries(values).map(([field, given]) => [field, structuredClone(pick(given))])) as any,
    validationMode: ValidationMode.OnRequest,
    validator: {
      ...createTestValidator(),
      compile: () => () => [...verdict].map(([dataPath, message]) => ({ dataPath, message })),
    },
  }) as unknown as FieldNode;
  applyAndSettle(() => mountFieldNode(root as any));
  const done: unknown[] = [];
  let moved = 0;
  const validate = async (input: number) => {
    const places = listPlaces(root.value);
    const scope = pick(places.filter((path) => root.find(path)?.path === path));
    verdict = new Map(places.filter(() => next() < 0.6).map((path) => [path, input + ' at ' + path]));
    done.push(['validate', scope, [...verdict.keys()]]);
    await (root.find(scope) as FieldNode).validate();
    ledger.judge(scope, verdict);
  };
  const change = () => {
    const field = pick(Object.keys(values));
    const node = root.find('/' + field) as FieldNode & Record<string, any>;
    const list = node.value as unknown;
    if (!Array.isArray(list) || next() < 0.4) {
      // An item that a whole write brings starts without errors until the next validation, which the ledger does not know.
      const given = values[field]!.filter((value) => !Array.isArray(value) || !Array.isArray(list) || value.length === list.length);
      const value = structuredClone(given.length ? pick(given) : list);
      done.push(['set', field, value]);
      root.setValue({ [field]: value } as never, SetValueOption.Merge);
      return;
    }
    const { length } = list;
    const index = int(Math.max(length, 1));
    const verb = pick(length ? ['remove', 'insert', 'push', 'pop', 'clear'] : ['insert', 'push']);
    const item = structuredClone(pick(ITEMS));
    done.push([verb, field, index, item]);
    if (verb === 'insert') node.insert(index, item);
    else if (verb === 'push') node.push(item);
    else node[verb](index);
    const at = verb === 'push' ? length : verb === 'pop' ? length - 1 : verb === 'clear' ? 0 : index;
    const isAdded = verb === 'insert' || verb === 'push';
    ledger.splice('/' + field, length, at, isAdded ? 0 : verb === 'clear' ? length : 1, isAdded ? 1 : 0);
    moved++;
  };
  for (let input = 0; input < INPUTS; input++) {
    const readEvents = watchErrors(root);
    if (input === 0 || next() < 0.35) await validate(input);
    else if (next() < 0.7) applyAndSettle(change);
    else
      applyAndSettle(() =>
        root.batch(() => {
          done.push('batch');
          for (let count = 0; count < 3; count++) change();
        }),
      );
    const { heard, changed } = readEvents();
    const shown = { ...readShown(root), heard };
    const expected = { ...ledger.read(root, isDeclared), heard: changed };
    if (JSON.stringify(shown) !== JSON.stringify(expected)) return { different: [name, seed, done, shown, expected], moved };
  }
  return { different: [], moved };
};

it.each(Object.keys(FORMS))('stay with their places through inputs and validations of parts, %s', async (name) => {
  const different: unknown[] = [];
  let moved = 0;
  for (let seed = 1; seed <= WALKS; seed++) {
    const result = await walk(name, seed);
    if (result.different.length) different.push(result.different);
    moved += result.moved;
  }
  expect(different).toEqual([]);
  if (name.includes(' item') || name.includes(' list')) expect(moved).toBeGreaterThan(WALKS);
});
