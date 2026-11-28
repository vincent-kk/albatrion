import { afterEach, expect, it, vi } from 'vitest';

import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { createRoutingTree } from './fixtures/createRoutingTree';

/** Work counted while routing: authored schema reads, fragment table reads and map lookups. */
interface RoutingWork {
  /** Property reads and own-key checks on the authored schema objects. */
  schemaReads: number;
  /** Reads of an entry of the blueprint's fragment table. */
  fragmentReads: number;
  /** `Map#get` calls. */
  lookups: number;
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

/**
 * Mount the items form, build its routing index with one issue, then count the work of routing
 * the first `count` of 100 item issues in one pass; the pass's own preparation is counted once.
 * @param size - Number of unrelated properties and definitions in the schema.
 * @param count - Number of issues routed in the counted pass.
 * @returns The counted work, and whether each item shows exactly its selected branch's issue.
 */
const measure = (size: number, count: number) => {
  const work = {
    schemaReads: 0,
    fragmentReads: 0,
    lookups: 0,
    isCounting: false,
  };
  const schema = countReads(itemsSchema(size), work, new WeakMap());
  const root = createRoutingTree({
    jsonSchema: schema,
    defaultValue: {
      list: Array.from({ length: 100 }, (_, index) => ({
        kind: index % 2 ? 'y' : 'x',
        value: 'a',
      })),
    },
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
  const issues = Array.from({ length: 100 }, (_, index) => ({
    dataPath: `/list/${index}/value`,
    keyword: 'minLength',
    schemaPath: `#/properties/list/items/oneOf/${index % 2 ? 0 : 1}/properties/value/minLength`,
  }));
  routeValidationIssues([root], issues.slice(0, 1));
  const get = Map.prototype.get;
  vi.spyOn(Map.prototype, 'get').mockImplementation(function (
    this: Map<unknown, unknown>,
    key: unknown,
  ) {
    if (work.isCounting) work.lookups++;
    return get.call(this, key);
  });
  work.isCounting = true;
  routeValidationIssues([root], issues.slice(0, count));
  work.isCounting = false;
  vi.restoreAllMocks();
  const list = root.__childrenByName__?.list;
  const isShownNone = issues
    .slice(0, count)
    .every(
      (issue, index) =>
        !readFieldNodeErrors(
          list?.__childrenByName__?.[index]?.__childrenByName__?.value ?? root,
        ).includes(issue),
    );
  const { isCounting: _, ...counted } = work;
  return { work: counted, isShownNone };
};

it('routes 100 issues on one host with work linear in the issues and independent of the blueprint size', () => {
  const counts = [2, 50, 98];
  const small = counts.map((count) => measure(0, count));
  const large = counts.map((count) => measure(200, count));
  expect([...small, ...large].every((result) => result.isShownNone)).toBe(true);
  for (const key of ['schemaReads', 'fragmentReads', 'lookups'] as const) {
    const [first, middle, last] = small.map((result) => result.work[key]);
    const [largeFirst, largeMiddle, largeLast] = large.map(
      (result) => result.work[key],
    );
    expect(middle - first).toBeGreaterThan(0);
    expect(last - middle).toBe(middle - first);
    expect([largeMiddle - largeFirst, largeLast - largeMiddle]).toEqual([
      middle - first,
      last - middle,
    ]);
  }
});
