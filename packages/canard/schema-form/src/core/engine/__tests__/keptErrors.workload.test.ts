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
const GATED = [1, { n: 1, x: 1 }, { n: 2, x: 2 }, { n: 0, x: 3 }];

/** Forms whose fields take values of several kinds and are always there, with the values to write at each field. */
interface WalkedForm {
  readonly properties: object;
  readonly values: Record<string, readonly unknown[]>;
  /** The addresses that have a declaration; one of them without a field shows its errors nowhere. */
  readonly declared: RegExp;
  /** What a list method adds; the values with `x` when left out. */
  readonly items?: readonly unknown[];
}
const FORMS: Record<string, WalkedForm> = {
  'beside a sibling': {
    properties: { p: either({ x: number }), s: number },
    values: { p: ITEMS, s: [1, 2] },
    declared: /\/x$/,
  },
  'inside another one': {
    properties: { q: either({ p: either({ x: number }), y: number }) },
    values: { q: [1, { p: 1 }, { p: { x: 1 }, y: 2 }, { y: 1 }] },
    declared: /\/[pxy]$/,
  },
  'as items': {
    properties: { r: { type: 'array', items: either({ x: number }) }, s: number },
    values: { r: [[], [1], [{ x: 1 }, 2], [1, { x: 1 }, 3]], s: [1] },
    declared: /\/(\d+|x)$/,
  },
  'as items of another declaration each': {
    properties: { r: { type: 'array', prefixItems: [number, either({})], items: either({ x: number }) } },
    values: { r: [[1], [1, { x: 1 }, { x: 2 }], [{ x: 1 }, 1, 2, { x: 3 }]] },
    declared: /^\/r\/(\d+|(?![01]\/)\d+\/x)$/,
  },
  'as items past the last declared one': {
    properties: { r: { type: 'array', prefixItems: [either({ x: number })] } },
    values: { r: [[1], [{ x: 1 }, { x: 2 }, 3], [1, 2]] },
    declared: /\/(0|x)$/,
  },
  'with a field that another one hides': {
    properties: { p: either({ n: number, x: { ...number, controls: { active: '../n === 1' } }, y: number }) },
    values: { p: [...GATED, { n: 1, y: 1 }] },
    declared: /\/[nxy]$/,
  },
  'as items with a field that another item hides': {
    properties: {
      r: { type: 'array', items: either({ n: number, x: { ...number, controls: { active: '../n >= /r/0/n' } } }) },
    },
    values: { r: [[], [GATED[1], GATED[2]], [GATED[3], GATED[1]], [GATED[2], 1, GATED[1]]] },
    declared: /\/(\d+|[nx])$/,
    items: GATED,
  },
  'as items of lists in a list': {
    properties: { r: { type: 'array', items: { type: ['number', 'array'], items: either({ x: number }) } } },
    values: { r: [[], [1, [1, { x: 1 }]], [[{ x: 1 }], [2]], [[], 1, [{ x: 1 }, 1]]] },
    declared: /\/(\d+|x)$/,
    items: [1, [], [1, { x: 1 }], [{ x: 2 }]],
  },
  'in a list without fields': {
    properties: { r: { type: ['number', 'array'] }, s: number },
    values: { r: [1, [1, 2, 3], [{ x: 1 }, 2]], s: [1] },
    declared: /^$/,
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

/** What a node tells of its errors: the bit of the event, and the list to read afterwards. */
const LISTS = {
  errors: FieldNodeEventType.UpdateError,
  unboundErrors: FieldNodeEventType.UpdateUnboundError,
  globalErrors: FieldNodeEventType.UpdateGlobalError,
} as const;

/** List every node of a form. */
const listNodes = (node: FieldNode): FieldNode[] => [node, ...(node.children ?? []).flatMap((child) => listNodes(child as FieldNode))];

/** Listen to every node: which lists it hears of, and which are others afterwards. A list that is equal must be the same object. */
const watchErrors = (root: FieldNode) => {
  const heard = new Set<string>();
  const watched = listNodes(root).map((node) => {
    const lists = Object.keys(LISTS).filter((key) => key !== 'globalErrors' || node === root) as (keyof typeof LISTS)[];
    return {
      node,
      before: lists.map((key) => [key, node[key]] as const),
      stop: node.subscribe(({ type }) => {
        for (const key of lists) if (type & LISTS[key]) heard.add(node.path + ' ' + key);
      }),
    };
  });
  return () => {
    const changed: string[] = [];
    const live = watched.filter(({ node, stop }) => (stop(), root.find(node.path) === node));
    for (const { node, before } of live) for (const [key, list] of before) if (node[key] !== list) changed.push(node.path + ' ' + key);
    const names = live.flatMap(({ node, before }) => before.map(([key]) => node.path + ' ' + key));
    return { heard: names.filter((name) => heard.has(name)), changed };
  };
};

/** Tell the ledger which fields went and came below the objects and lists that stayed, except the items that a list method moved. */
const watchFields = (root: FieldNode, ledger: ReturnType<typeof createPlaceLedger>) => {
  const nameFields = (node: FieldNode) => node.children?.map(({ name }) => name);
  const before = listNodes(root).map((node) => ({ node, names: nameFields(node), isList: Array.isArray(node.value) }));
  return (edited?: FieldNode) => {
    for (const { node, names, isList } of before) {
      const next = nameFields(node);
      if (node === edited || !names || !next || root.find(node.path) !== node || isList !== Array.isArray(node.value)) continue;
      for (const name of [...names, ...next]) if (!names.includes(name) || !next.includes(name)) ledger.end(node.path + '/' + name);
    }
  };
};

/** Apply random inputs, some of them in batches, and validations of parts to a form. Compare its errors with the ledger after each. */
const walk = async (name: string, seed: number): Promise<{ different: unknown[]; moved: number }> => {
  const { properties, values, declared, items = ITEMS } = FORMS[name]!;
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
    const report = watchFields(root, ledger);
    const lists = listNodes(root).filter(({ value }) => Array.isArray(value));
    if (!lists.length || next() < 0.4) {
      const field = pick(Object.keys(values));
      const value = structuredClone(pick(values[field]!));
      done.push(['set', field, value]);
      root.setValue({ [field]: value } as never, SetValueOption.Merge);
      return report();
    }
    const node = pick(lists) as FieldNode & Record<string, any>;
    const { length } = node.value as unknown as unknown[];
    const index = int(Math.max(length, 1));
    const verb = pick(length ? ['remove', 'insert', 'push', 'pop', 'clear'] : ['insert', 'push']);
    const item = structuredClone(pick(items));
    done.push([verb, node.path, index, item]);
    if (verb === 'insert') node.insert(index, item);
    else if (verb === 'push') node.push(item);
    else node[verb](index);
    const at = verb === 'push' ? length : verb === 'pop' ? length - 1 : verb === 'clear' ? 0 : index;
    const isAdded = verb === 'insert' || verb === 'push';
    ledger.splice(node.path, length, at, isAdded ? 0 : verb === 'clear' ? length : 1, isAdded ? 1 : 0);
    report(node);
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
    const expected = { ...ledger.read(root, (path) => declared.test(path)), heard: changed };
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
