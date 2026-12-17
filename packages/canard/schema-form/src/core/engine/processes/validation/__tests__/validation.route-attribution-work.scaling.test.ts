import { afterEach, expect, it, vi } from 'vitest';

import type { ValidationIssue } from '../types/issue';
import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { createRoutingTree } from './fixtures/createRoutingTree';

/** Work counted while routing: authored schema reads, fragment table reads, map lookups and array appends. */
interface RoutingWork {
  /** Property reads and own-key checks on the authored schema objects. */
  schemaReads: number;
  /** Reads of an entry of the blueprint's fragment table. */
  fragmentReads: number;
  /** `Map#get` calls. */
  lookups: number;
  /** `Array#push` calls: lists built while routing, such as the readings collected for an issue. */
  appends: number;
}

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Wrap an authored schema so that reads are counted while `work.isCounting` is set; nested
 * objects are wrapped once, so identity stays stable for the blueprint.
 * @param schema - Authored object.
 * @param work - Counter receiving the reads.
 * @param wrapped - Proxies already made, by target.
 * @returns The counting proxy.
 */
const countReads = (
  schema: Record<string, unknown>,
  work: RoutingWork & { isCounting: boolean },
  wrapped: WeakMap<object, Record<string, unknown>>,
): Record<string, unknown> => {
  const known = wrapped.get(schema);
  if (known) return known;
  const proxy = new Proxy(schema, {
    get(target, key, receiver) {
      if (work.isCounting) work.schemaReads++;
      const value: unknown = Reflect.get(target, key, receiver);
      return isRecord(value) ? countReads(value, work, wrapped) : value;
    },
    getOwnPropertyDescriptor(target, key) {
      if (work.isCounting) work.schemaReads++;
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
  wrapped.set(schema, proxy);
  return proxy;
};

/**
 * Narrow an authored value to an object whose reads can be counted.
 * @param value - Any authored value.
 * @returns True for a non-null object, arrays included.
 */
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object';

/**
 * An array of discriminated items whose unselected branch is decided per item, with `size`
 * unrelated properties and referenced definitions beside it.
 * @param size - Number of unrelated properties and definitions.
 * @returns A fresh authored schema.
 */
const itemsSchema = (size: number): Record<string, unknown> => {
  const properties: Record<string, object> = {};
  const $defs: Record<string, object> = {};
  for (let index = 0; index < size; index++) {
    properties[`p${index}`] = { $ref: `#/$defs/d${index}` };
    $defs[`d${index}`] = {
      type: 'object',
      properties: { [`q${index}`]: { type: 'string', minLength: index } },
      anyOf: [{ required: [`q${index}`] }, { maxProperties: index }],
    };
  }
  return {
    type: 'object',
    properties: {
      list: {
        type: 'array',
        items: {
          type: 'object',
          controls: { discriminator: 'kind' },
          properties: { kind: { type: 'string' }, value: { type: 'string' } },
          oneOf: [
            { properties: { kind: { const: 'x' }, value: { minLength: 3 } } },
            { properties: { kind: { const: 'y' }, value: { minLength: 5 } } },
          ],
        },
      },
      ...properties,
    },
    $defs,
  };
};

/** A form, the issues routed on it and where each issue's node sits. */
interface WorkScene {
  /** Authored schema; a fresh object per call. */
  readonly schema: Record<string, unknown>;
  /** Load value of the form. */
  readonly defaultValue: unknown;
  /** The 100 issues, in routing order. */
  readonly issues: readonly ValidationIssue[];
  /** Instance path tokens of the node an issue resolves to. */
  readonly nodePath: (index: number) => readonly string[];
}

/**
 * The items form: 100 discriminated items, each issue raised in its item's unselected branch.
 * @param size - Number of unrelated properties and definitions in the schema.
 * @returns A fresh scene.
 */
const itemsScene = (size: number): WorkScene => ({
  schema: itemsSchema(size),
  defaultValue: {
    list: Array.from({ length: 100 }, (_, index) => ({
      kind: index % 2 ? 'y' : 'x',
      value: 'a',
    })),
  },
  issues: Array.from({ length: 100 }, (_, index) => ({
    dataPath: `/list/${index}/value`,
    keyword: 'minLength',
    schemaPath: `#/properties/list/items/oneOf/${index % 2 ? 0 : 1}/properties/value/minLength`,
  })),
  nodePath: (index) => ['list', String(index), 'value'],
});

/**
 * A union form whose unselected branch references one string definition at properties
 * `p0`..`p<size-1>`, so the reference string is written `size` times and every reading of an
 * issue through it is off; the issues alternate between `p0` and `p1`.
 * @param size - Number of properties writing the reference, at least 2.
 * @returns A fresh scene.
 */
const repeatedReferenceScene = (size: number): WorkScene => {
  const properties: Record<string, object> = { kind: { type: 'string' } };
  const referencing: Record<string, object> = { kind: { const: 'y' } };
  for (let index = 0; index < size; index++) {
    properties[`p${index}`] = { type: 'string' };
    referencing[`p${index}`] = { $ref: '#/$defs/S' };
  }
  return {
    schema: {
      type: 'object',
      controls: { discriminator: 'kind' },
      properties,
      oneOf: [
        { properties: { kind: { const: 'x' } } },
        { properties: referencing },
      ],
      $defs: { S: { type: 'string', minLength: 3 } },
    },
    defaultValue: { kind: 'x', p0: 'a', p1: 'b' },
    issues: Array.from({ length: 100 }, (_, index) => ({
      dataPath: `/p${index % 2}`,
      keyword: 'minLength',
      schemaPath: '#/$defs/S/minLength',
    })),
    nodePath: (index) => [`p${index % 2}`],
  };
};

/**
 * A union form whose unselected branch constrains the property `a/b`, which a location writes
 * pointer-escaped, beside `size` referenced definitions that hold a property of the same name;
 * every issue is off.
 * @param size - Number of referenced definitions holding the property `a/b`.
 * @returns A fresh scene.
 */
const escapedKeyScene = (size: number): WorkScene => {
  const properties: Record<string, object> = {
    kind: { type: 'string' },
    'a/b': { type: 'string' },
  };
  const $defs: Record<string, object> = {};
  for (let index = 0; index < size; index++) {
    properties[`q${index}`] = { $ref: `#/$defs/d${index}` };
    $defs[`d${index}`] = {
      type: 'object',
      properties: { 'a/b': { type: 'string', minLength: 1 } },
    };
  }
  return {
    schema: {
      type: 'object',
      controls: { discriminator: 'kind' },
      properties,
      oneOf: [
        { properties: { kind: { const: 'x' } } },
        { properties: { kind: { const: 'y' }, 'a/b': { minLength: 3 } } },
      ],
      $defs,
    },
    defaultValue: { kind: 'x', 'a/b': 'a' },
    issues: Array.from({ length: 100 }, () => ({
      dataPath: '/a~1b',
      keyword: 'minLength',
      schemaPath: '#/oneOf/1/properties/a~1b/minLength',
    })),
    nodePath: () => ['a/b'],
  };
};

/**
 * A union form whose unselected branch applies a string definition at `a`, beside `size`
 * referenced definitions that hold the given keyword; every issue restarts its location at the
 * root, as a separately compiled reference writes it, so its rest is empty and any object
 * holding `minLength` fits it.
 * @param size - Number of referenced definitions beside the applied one.
 * @param keyword - The keyword every other definition holds: `minLength` like the issue, or `maxLength`.
 * @returns A fresh scene.
 */
const restartedLocationScene = (size: number, keyword: string): WorkScene => {
  const properties: Record<string, object> = {
    kind: { type: 'string' },
    a: { type: 'string' },
  };
  const $defs: Record<string, object> = {
    S: { type: 'string', minLength: 3 },
  };
  for (let index = 0; index < size; index++) {
    properties[`q${index}`] = { $ref: `#/$defs/d${index}` };
    $defs[`d${index}`] = { type: 'string', [keyword]: 9 };
  }
  return {
    schema: {
      type: 'object',
      controls: { discriminator: 'kind' },
      properties,
      oneOf: [
        { properties: { kind: { const: 'x' } } },
        { properties: { kind: { const: 'y' }, a: { $ref: '#/$defs/S' } } },
      ],
      $defs,
    },
    defaultValue: { kind: 'x', a: 'v' },
    issues: Array.from({ length: 100 }, () => ({
      dataPath: '/a',
      keyword: 'minLength',
      schemaPath: '#/minLength',
    })),
    nodePath: () => ['a'],
  };
};

/**
 * Mount a scene's form, build its routing index with one issue, then count the work of routing
 * the first `count` of its issues in one pass; the pass's own preparation is counted once.
 * @param scene - The form and its issues.
 * @param count - Number of issues routed in the counted pass.
 * @returns The counted work, and how many of the routed issues their node shows.
 */
const measure = (scene: WorkScene, count: number) => {
  const work = {
    schemaReads: 0,
    fragmentReads: 0,
    lookups: 0,
    appends: 0,
    isCounting: false,
  };
  const schema = countReads(scene.schema, work, new WeakMap());
  const root = createRoutingTree({
    jsonSchema: schema,
    defaultValue: scene.defaultValue,
  });
  const blueprint = root.runtime.blueprint;
  const fragments = new Proxy(blueprint.fragments, {
    get(target, key, receiver) {
      if (work.isCounting && typeof key === 'string' && /^\d+$/.test(key))
        work.fragmentReads++;
      return Reflect.get(target, key, receiver);
    },
  });
  root.runtime.blueprint = { ...blueprint, fragments };
  const issues = scene.issues.map((issue) => ({ ...issue }));
  routeValidationIssues([root], issues.slice(0, 1));
  const get = Map.prototype.get;
  vi.spyOn(Map.prototype, 'get').mockImplementation(function (
    this: Map<unknown, unknown>,
    key: unknown,
  ) {
    if (work.isCounting) work.lookups++;
    return get.call(this, key);
  });
  const push = Array.prototype.push;
  Array.prototype.push = function (this: unknown[], ...items: unknown[]) {
    if (work.isCounting) work.appends++;
    return push.apply(this, items);
  };
  work.isCounting = true;
  try {
    routeValidationIssues([root], issues.slice(0, count));
  } finally {
    work.isCounting = false;
    Array.prototype.push = push;
    vi.restoreAllMocks();
  }
  const shown = issues.slice(0, count).filter((issue, index) => {
    let node = root;
    for (const token of scene.nodePath(index))
      node = node.__childrenByName__?.[token] ?? root;
    return readFieldNodeErrors(node).includes(issue);
  }).length;
  const { isCounting: _, ...counted } = work;
  return { work: counted, shown };
};

/**
 * Assert that routing 2, 50 and 98 issues grows the work by equal steps, the same for every scene.
 * @param small - Results of the smallest scene for the three counts.
 * @param larger - Results of each larger scene for the three counts.
 */
const expectEqualIncrements = (
  small: readonly ReturnType<typeof measure>[],
  ...larger: readonly (readonly ReturnType<typeof measure>[])[]
) => {
  for (const key of [
    'schemaReads',
    'fragmentReads',
    'lookups',
    'appends',
  ] as const) {
    const [first, middle, last] = small.map((result) => result.work[key]);
    expect(middle - first).toBeGreaterThan(0);
    expect(last - middle).toBe(middle - first);
    for (const large of larger) {
      const [largeFirst, largeMiddle, largeLast] = large.map(
        (result) => result.work[key],
      );
      expect([largeMiddle - largeFirst, largeLast - largeMiddle]).toEqual([
        middle - first,
        last - middle,
      ]);
    }
  }
};

/** Issue counts routed in the counted passes. */
const COUNTS = [2, 50, 98];

it('routes 100 issues on one host with work linear in the issues and independent of the blueprint size', () => {
  const small = COUNTS.map((count) => measure(itemsScene(0), count));
  const large = COUNTS.map((count) => measure(itemsScene(200), count));
  expect([...small, ...large].map((result) => result.shown)).toEqual([
    0, 0, 0, 0, 0, 0,
  ]);
  expectEqualIncrements(small, large);
});

it('routes 100 issues through a reference with work independent of how often the reference is written', () => {
  const small = COUNTS.map((count) =>
    measure(repeatedReferenceScene(2), count),
  );
  const large = COUNTS.map((count) =>
    measure(repeatedReferenceScene(200), count),
  );
  expect([...small, ...large].map((result) => result.shown)).toEqual([
    0, 0, 0, 0, 0, 0,
  ]);
  expectEqualIncrements(small, large);
});

it('reads an issue under a property name the validator escapes, with work independent of the blueprint size', () => {
  const small = COUNTS.map((count) => measure(escapedKeyScene(2), count));
  const large = COUNTS.map((count) => measure(escapedKeyScene(200), count));
  expect([...small, ...large].map((result) => result.shown)).toEqual([
    0, 0, 0, 0, 0, 0,
  ]);
  expectEqualIncrements(small, large);
});

it('reads a location restarted at the root with work independent of how many definitions hold its keyword', () => {
  const [small, middle, large] = [2, 200, 2000].map((size) =>
    COUNTS.map((count) => measure(restartedLocationScene(size, 'minLength'), count)),
  );
  expect([...small, ...middle, ...large].map((result) => result.shown)).toEqual([
    2, 50, 98, 2, 50, 98, 2, 50, 98,
  ]);
  expectEqualIncrements(small, middle, large);
});

it('reads a location restarted at the root with work independent of how many definitions hold another keyword', () => {
  const [small, middle, large] = [2, 200, 2000].map((size) =>
    COUNTS.map((count) => measure(restartedLocationScene(size, 'maxLength'), count)),
  );
  expect([...small, ...middle, ...large].map((result) => result.shown)).toEqual([
    0, 0, 0, 0, 0, 0, 0, 0, 0,
  ]);
  expectEqualIncrements(small, middle, large);
});
