import type { Dictionary } from '@aileron/declare';

import { createRandom } from '@/schema-form/core/engine/__tests__/fixtures/createRandom';
import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';

import { addKeywordNamedDefinition } from './addKeywordNamedDefinition';
import type { RouteOracleDialect } from './routeOracleValidators';

/** One generated schema and the load value the form validates against it. */
export interface RouteCase {
  /** Authored schema; a fresh object per call. */
  readonly schema: BlueprintSchema;
  /** Load value of the form. */
  readonly value: unknown;
  /** Whether a member text fails a leaf constraint of the branch its `kind` names, at some union host. */
  readonly failsSelected: boolean;
  /** Whether a member text fails a leaf constraint of another branch, at some union host. */
  readonly failsUnselected: boolean;
}

/** A generated subschema with a maker of fresh values for it. */
interface Part {
  /** Authored subschema. */
  readonly schema: Dictionary<unknown>;
  /** Value for one instance of the subschema; `depth` bounds recursion. */
  readonly make: (depth: number) => unknown;
}

/** Texts a string member takes: each passes some leaf constraints and fails others. */
const TEXTS = ['a', 'abc', 'yz', 'yabc', ''];

/** Ordinary property names. */
const PLAIN_NAMES = ['a', 'b', 'c', 'd', 'v'];

/** Property names equal to keywords, or holding characters that pointers and URIs escape, non-ASCII letters among them. */
const TRAP_NAMES = [
  'oneOf',
  'items',
  'properties',
  '$defs',
  'definitions',
  'a/b',
  't~1',
  'p%20',
  'x y',
  '이름',
];

/** Applicators the form binds nothing for, at object level, in draft-07 spelling. */
const OBJECT_UNTRACKED = [
  'if',
  'not',
  'dependencies',
  'patternProperties',
  'additionalProperties',
  'propertyNames',
  'unevaluatedProperties',
];

/** Applicators the form binds nothing for, on a string array. */
const ARRAY_UNTRACKED = ['contains', 'unevaluatedItems'];

/** Most nested instance depth a generated union host or recursion reaches. */
const MaximumDEPTH = 3;

/**
 * Generate a small schema and a load value from a seed, combining unions, references and
 * applicators the form binds nothing for, each with a probability the seed chooses. The draws
 * do not depend on the dialect, which only spells tuples (`items` array or `prefixItems`) and
 * property dependencies (`dependencies` or `dependentSchemas`), so one seed names the same
 * case for every validator. Leaf constraints (`pattern`, `minLength`, `const`, `maxLength`)
 * fail visibly, and member texts are drawn so that a leaf may fail in a selected branch, in
 * an unselected branch, in both or in neither. Some seeds then receive a definition named like a
 * child keyword (`addKeywordNamedDefinition`), drawn from a stream of their own.
 * @param seed - Any integer; equal seeds give equal cases.
 * @param dialect - Tuple and dependency keyword family of the validator.
 * @returns A fresh schema and value.
 */
export const generateRouteCase = (
  seed: number,
  dialect: RouteOracleDialect,
): RouteCase => {
  const random = createRandom(seed);
  const chance = (probability: number) => random.next() < probability;
  const weight = () => 0.15 + random.next() * 0.5;
  const odds = {
    union: weight(),
    reference: weight(),
    untracked: weight(),
    trapName: weight(),
    shape: weight(),
    resource: weight(),
    pass: 0.4 + random.next() * 0.6,
  };
  const defsKey = chance(0.5) ? '$defs' : 'definitions';
  const defs: Dictionary<unknown> = {};
  const makers = new Map<string, (depth: number) => unknown>();
  const stringTargets: string[] = [];
  let defCount = 0;
  let resourceCount = 0;
  const escape = (name: string) =>
    encodeURIComponent(name.replace(/~/g, '~0').replace(/\//g, '~1'));
  const defPointer = (name: string) => `#/${defsKey}/${name}`;
  const addDef = (schema: unknown, make: (depth: number) => unknown) => {
    const name = `d${defCount++}`;
    defs[name] = schema;
    makers.set(name, make);
    return name;
  };
  const text = () => random.pick(TEXTS);
  const leaf = (): Dictionary<unknown> =>
    random.pick([
      () => ({ minLength: 3 }),
      () => ({ pattern: '^y' }),
      () => ({ const: 'abc' }),
      () => ({ maxLength: 2 }),
    ])();
  const stringDef = () => {
    const name = addDef({ type: 'string', ...leaf() }, text);
    stringTargets.push(defPointer(name));
    return name;
  };
  const resource = () => {
    const shared = stringDef();
    const id = `https://example.com/seed${seed}/r${resourceCount++}`;
    const name = addDef(
      {
        $id: id,
        type: 'string',
        allOf: [{ $ref: `#/${defsKey}/${shared}` }],
        [defsKey]: { [shared]: leaf() },
      },
      text,
    );
    stringTargets.push(defPointer(name));
    return name;
  };
  const alias = () => {
    const target = stringTarget();
    const name = addDef({ $ref: target }, text);
    stringTargets.push(defPointer(name));
    return name;
  };
  const stringTarget = (): string => {
    if (chance(odds.resource * 0.4)) return defPointer(resource());
    if (stringTargets.length && chance(0.6)) return random.pick(stringTargets);
    return defPointer(
      chance(0.3) && stringTargets.length ? alias() : stringDef(),
    );
  };
  const stringReference = (): Dictionary<unknown> => {
    const target = stringTarget();
    const roll = random.next();
    if (roll < 0.2) return { $ref: target, minLength: 1 };
    if (roll < 0.35) return { $ref: target, allOf: [{ $ref: target }] };
    return { $ref: target };
  };
  const held = (): Dictionary<unknown> => {
    const roll = random.next();
    if (roll < 0.34) return leaf();
    if (roll < 0.67)
      return { [chance(0.5) ? 'oneOf' : 'anyOf']: [leaf(), leaf()] };
    return stringReference();
  };
  const names = (count: number, taken: readonly string[] = []): string[] => {
    const picked: string[] = [];
    while (picked.length < count) {
      const name = random.pick(
        chance(odds.trapName) ? TRAP_NAMES : PLAIN_NAMES,
      );
      if (!picked.includes(name) && !taken.includes(name)) picked.push(name);
    }
    return picked;
  };
  const addObjectUntracked = (
    schema: Dictionary<unknown>,
    members: string[],
  ) => {
    const keyword = random.pick(OBJECT_UNTRACKED);
    const member = random.pick(members);
    if (keyword === 'if') {
      schema.if = { properties: { [member]: held() } };
      schema.then = { properties: { [member]: leaf() } };
    } else if (keyword === 'not')
      schema.not = { properties: { [member]: held() } };
    else if (keyword === 'dependencies')
      schema[dialect === '2020-12' ? 'dependentSchemas' : 'dependencies'] = {
        [member]: { properties: { [random.pick(members)]: held() } },
      };
    else if (keyword === 'patternProperties')
      schema.patternProperties = { [chance(0.5) ? '.' : '^e']: held() };
    else schema[keyword] = held();
  };
  const passing = (constraint: Dictionary<unknown>) =>
    constraint.const === 'abc' ? 'abc' : constraint.maxLength ? 'yz' : 'yabc';
  const isSatisfied = (constraint: Dictionary<unknown>, member: string) =>
    constraint.const !== undefined
      ? member === constraint.const
      : typeof constraint.maxLength === 'number'
        ? member.length <= constraint.maxLength
        : typeof constraint.minLength === 'number'
          ? member.length >= constraint.minLength
          : member.startsWith('y');
  const fails = { selected: false, unselected: false };
  const branchMember = (
    pointer: string,
    leaves: Dictionary<Dictionary<unknown>>,
    member: string,
  ): Dictionary<unknown> => {
    if (chance(odds.reference)) return stringReference();
    stringTargets.push(pointer);
    const constraint = leaf();
    leaves[member] = constraint;
    return constraint;
  };
  const objectDef = (members: string[]) => {
    const schema: Dictionary<unknown> = chance(0.5)
      ? {
          [chance(0.5) ? 'oneOf' : 'anyOf']: [
            { properties: { [random.pick(members)]: leaf() } },
            { properties: { [random.pick(members)]: leaf() } },
          ],
        }
      : { properties: { [random.pick(members)]: leaf() } };
    if (chance(odds.untracked)) addObjectUntracked(schema, members);
    return addDef(schema, () => ({}));
  };
  const branch = (
    kind: string,
    members: string[],
    pointer: string,
    hasTags: boolean,
    leaves: Dictionary<Dictionary<unknown>>,
  ): Dictionary<unknown> => {
    const properties: Dictionary<unknown> = { kind: { const: kind } };
    for (const member of members)
      if (chance(0.7))
        properties[member] = branchMember(
          `${pointer}/properties/${escape(member)}`,
          leaves,
          member,
        );
    const schema: Dictionary<unknown> = { properties };
    if (hasTags && chance(odds.untracked))
      properties.tags = { [random.pick(ARRAY_UNTRACKED)]: held() };
    if (chance(0.25)) schema.required = [random.pick(members)];
    if (chance(0.1)) schema.additionalProperties = false;
    if (chance(odds.untracked)) addObjectUntracked(schema, members);
    if (chance(odds.union * 0.4))
      schema[chance(0.5) ? 'oneOf' : 'anyOf'] = [
        { properties: { [random.pick(members)]: leaf() } },
        { properties: { [random.pick(members)]: leaf() } },
      ];
    if (chance(odds.reference * 0.5))
      schema.allOf = [{ $ref: defPointer(objectDef(members)) }];
    return schema;
  };
  const host = (
    depth: number,
    pointer: string,
    extra: Dictionary<Part> = {},
  ): Part => {
    const members = names(1 + random.int(3), Object.keys(extra));
    const kinds = chance(0.3) ? ['x', 'y', 'w'] : ['x', 'y'];
    const hasTags = chance(odds.untracked);
    const properties: Dictionary<unknown> = { kind: { type: 'string' } };
    for (const member of members) properties[member] = { type: 'string' };
    if (hasTags) properties.tags = { type: 'array', items: { type: 'string' } };
    const inner: Dictionary<Part> = { ...extra };
    if (depth < MaximumDEPTH && chance(odds.union * 0.5)) {
      const name = random.pick(
        ['inner', 'items', 'oneOf'].filter(
          (key) => !members.includes(key) && !(key in extra),
        ),
      );
      inner[name] = member(depth + 1, `${pointer}/properties/${escape(name)}`);
    }
    for (const [name, part] of Object.entries(inner))
      properties[name] = part.schema;
    const keyword = chance(0.6) ? 'oneOf' : 'anyOf';
    const schema: Dictionary<unknown> = {
      type: 'object',
      ...(chance(0.6) ? { controls: { discriminator: 'kind' } } : {}),
      properties,
    };
    const leaves = kinds.map((): Dictionary<Dictionary<unknown>> => ({}));
    schema[keyword] = kinds.map((kind, index) =>
      branch(
        kind,
        members,
        `${pointer}/${keyword}/${index}`,
        hasTags,
        leaves[index],
      ),
    );
    if (chance(0.25)) schema.required = [random.pick(members)];
    const isClosed = chance(0.15);
    if (isClosed) schema.additionalProperties = false;
    else if (chance(odds.untracked * 0.5)) addObjectUntracked(schema, members);
    const make = (level: number) => {
      const index = random.int(kinds.length);
      const isSelecting = chance(0.9);
      const value: Dictionary<unknown> = {
        kind: isSelecting ? kinds[index] : 'z',
      };
      for (const name of members) {
        if (!chance(0.85)) continue;
        const own = leaves[index][name];
        const member = own && chance(odds.pass) ? passing(own) : text();
        value[name] = member;
        if (isSelecting)
          leaves.forEach((branchLeaves, at) => {
            const constraint = branchLeaves[name];
            if (constraint && !isSatisfied(constraint, member))
              fails[at === index ? 'selected' : 'unselected'] = true;
          });
      }
      if (hasTags) value.tags = [text(), text()].slice(0, 1 + random.int(2));
      for (const [name, part] of Object.entries(inner))
        if (chance(0.9)) value[name] = part.make(level + 1);
      if (chance(0.2)) value.e1 = text();
      return value;
    };
    return { schema, make };
  };
  const recursiveDef = (depth: number) => {
    const name = `d${defCount++}`;
    const self = { $ref: defPointer(name) };
    const next: Part = {
      schema: {
        type: 'array',
        items: chance(0.3) ? { $ref: defPointer(alias2(name)) } : self,
      },
      make: (level) =>
        level >= MaximumDEPTH || chance(0.3)
          ? []
          : [(makers.get(name) ?? (() => ({})))(level + 1)],
    };
    const part = host(depth, defPointer(name), { next });
    defs[name] = part.schema;
    makers.set(name, part.make);
    return name;
  };
  const alias2 = (target: string) =>
    addDef({ $ref: defPointer(target) }, (level) =>
      (makers.get(target) ?? (() => ({})))(level),
    );
  const hostDef = (depth: number) => {
    const name = `d${defCount++}`;
    const part = host(depth, defPointer(name));
    defs[name] = part.schema;
    makers.set(name, part.make);
    return name;
  };
  const referenced = (name: string): Part => {
    const make = (level: number) => (makers.get(name) ?? (() => ({})))(level);
    const roll = random.next();
    if (roll < 0.15)
      return { schema: { $ref: defPointer(name), type: 'object' }, make };
    if (roll < 0.25)
      return {
        schema: {
          $ref: defPointer(name),
          allOf: [{ $ref: defPointer(name) }],
        },
        make,
      };
    if (roll < 0.4) return { schema: { $ref: defPointer(alias2(name)) }, make };
    return { schema: { $ref: defPointer(name) }, make };
  };
  const member = (depth: number, pointer: string): Part => {
    const roll = random.next();
    if (roll < odds.shape * 0.5 || depth >= MaximumDEPTH)
      return host(depth, pointer);
    if (roll < 0.45)
      return referenced(chance(0.4) ? recursiveDef(depth) : hostDef(depth));
    if (roll < 0.65) {
      const item = chance(odds.reference)
        ? referenced(hostDef(depth + 1))
        : host(depth + 1, `${pointer}/items`);
      return {
        schema: { type: 'array', items: item.schema },
        make: (level) =>
          [item.make(level + 1), item.make(level + 1)].slice(
            0,
            1 + random.int(2),
          ),
      };
    }
    const tupleKey = dialect === '2020-12' ? 'prefixItems' : 'items';
    const first = host(depth + 1, `${pointer}/${tupleKey}/0`);
    const second = chance(odds.reference)
      ? referenced(hostDef(depth + 1))
      : host(depth + 1, `${pointer}/${tupleKey}/1`);
    return {
      schema: { type: 'array', [tupleKey]: [first.schema, second.schema] },
      make: (level) => [first.make(level + 1), second.make(level + 1)],
    };
  };
  const wrapped: Dictionary<Part> = {};
  for (const name of names(1 + random.int(2)))
    wrapped[name] = member(1, `#/properties/${escape(name)}`);
  if (chance(odds.reference * 0.5)) {
    wrapped.self = {
      schema: { type: 'array', items: { $ref: '#' } },
      make: () => [],
    };
  }
  let root: Part;
  if (chance(odds.union)) root = host(0, '#', wrapped);
  else {
    const properties: Dictionary<unknown> = {};
    for (const [name, part] of Object.entries(wrapped))
      properties[name] = part.schema;
    root = {
      schema: { type: 'object', properties },
      make: (level) => {
        const value: Dictionary<unknown> = {};
        for (const [name, part] of Object.entries(wrapped))
          value[name] = part.make(level);
        return value;
      },
    };
  }
  const value = root.make(0);
  if (wrapped.self && chance(0.5))
    Reflect.set(Object(value), 'self', [root.make(MaximumDEPTH)]);
  const schema = { ...root.schema, ...(defCount ? { [defsKey]: defs } : {}) };
  addKeywordNamedDefinition(seed, schema, defsKey);
  return {
    schema,
    value: JSON.parse(JSON.stringify(value)),
    failsSelected: fails.selected,
    failsUnselected: fails.unselected,
  };
};
