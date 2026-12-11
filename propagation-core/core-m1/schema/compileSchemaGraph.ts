// Check harness, outside the computing part: compiles a raw JSON Schema (the differential generators' input) into the
// core's graph. Expressions are the probe's own strings compiled by ./expr (`new Function`); the product supplies its
// graph from the Blueprint instead (p5/compileBlueprint.mts).
import { isDeepStrictEqual } from 'node:util';

import { compileExpression, resolvePointer } from '../expr';
import {
  ARRAY,
  CONTEXT,
  FLAG,
  GATE,
  K_ARRAY,
  K_BOOLEAN,
  K_NULL,
  K_NUMBER,
  K_OBJECT,
  K_STRING,
  LEAF,
  NT_ARRAY,
  NT_BOOLEAN,
  NT_NULL,
  NT_NUMBER,
  NT_OBJECT,
  NT_STRING,
  NT_UNION,
  OBJECT,
  VIRTUAL,
  finalize,
} from '../propagation/index';
import type { Graph } from '../propagation/index';
import { copyValue } from '../propagation/utils/values/copyValue';

/** Reserved context name read by an expression path that names a virtual group: always ⊥ (V1). */
const ABSENT = '\u0000virtual';

const graphs = new WeakMap<object, Graph>();

const FIELD_KEYS = new Set([
  'prefixItems',
  'additionalItems',
  'type',
  'properties',
  'items',
  'controls',
  'default',
  'oneOf',
  'anyOf',
  'allOf',
  'nullable',
  'options',
  'if',
  'then',
  'else',
]);

/** L8: the host-supplied condition predicate (condition schema, value) => boolean | undefined; undefined selects neither. */
let conditionPredicate: (
  condition: Record<string, unknown>,
  value: Record<string, unknown>,
) => boolean | undefined = () => undefined;

export function setConditionPredicate(
  predicate: typeof conditionPredicate,
): void {
  conditionPredicate = predicate;
}

const BRANCH_KEYS = new Set(['properties', 'controls']);

function unsupported(message: string): never {
  throw new Error(`unsupported: ${message}`);
}

const KIND_BITS: Record<string, number> = {
  string: K_STRING,
  number: K_NUMBER,
  integer: K_NUMBER,
  boolean: K_BOOLEAN,
  null: K_NULL,
  object: K_OBJECT,
  array: K_ARRAY,
};

const NODE_TYPE: Record<number, number> = {
  [K_STRING]: NT_STRING,
  [K_NUMBER]: NT_NUMBER,
  [K_BOOLEAN]: NT_BOOLEAN,
  [K_NULL]: NT_NULL,
  [K_OBJECT]: NT_OBJECT,
  [K_ARRAY]: NT_ARRAY,
};

/** Compile an authored schema into its static graph; cached by schema identity. */
export function compile(schema: Record<string, unknown>): Graph {
  const cached = graphs.get(schema);
  if (cached) return cached;
  const g = compileGraph(schema, '', 0, null, schema, new Map());
  finalize(g, false, new Set());
  graphs.set(schema, g);
  return g;
}

/** Compile an authored schema (or an item template at `prefix`) into a fresh static graph, without the cache. */
/** R6: resolve `{ $ref: '#/...' }` (no sibling keyword) by JSON pointer in the authored root document. */
function resolveRef(
  node: Record<string, unknown>,
  root: Record<string, unknown>,
): Record<string, unknown> {
  for (
    let hops = 0;
    node !== null && typeof node === 'object' && '$ref' in node;
    hops++
  ) {
    const ref = node.$ref;
    if (
      hops > 32 ||
      typeof ref !== 'string' ||
      !ref.startsWith('#') ||
      Object.keys(node).length !== 1
    )
      unsupported(`$ref form ${String(ref)}`);
    let at: unknown = root;
    for (const raw of ref.slice(1).split('/').slice(1)) {
      const token = decodeURIComponent(raw)
        .replace(/~1/g, '/')
        .replace(/~0/g, '~');
      at =
        at !== null && typeof at === 'object'
          ? (at as Record<string, unknown>)[token]
          : undefined;
    }
    if (at === null || typeof at !== 'object' || Array.isArray(at))
      unsupported(`$ref target ${ref}`);
    node = at as Record<string, unknown>;
  }
  return node;
}

export function compileGraph(
  schema: Record<string, unknown>,
  prefix: string,
  level: number,
  outer: Graph['outer'],
  root: Record<string, unknown>,
  compiling: Map<object, Graph>,
): Graph {
  const g: Graph = {
    count: 0,
    pointer: [],
    parent: [],
    key: [],
    kind: [],
    depth: [],
    maxDepth: 0,
    slot: [],
    children: [],
    childByKey: [],
    byPointer: new Map(),
    defaults: [],
    groupDefault: [],
    formula: [],
    reads: [],
    readers: [],
    rank: [],
    flagOf: [],
    owner: [],
    ownGate: [],
    branchGates: [],
    gated: [],
    contextSlots: [],
    level,
    template: [],
    externals: [],
    outer,
    view: [],
    loopOf: [],
    loops: [],
    inject: [],
    produced: [],
    xmember: [],
    prefix: [],
    memberGroups: [],
    accept: [],
    ntype: [],
    unset: [],
    inactiveValue: [],
    hasInactiveValue: [],
    twinsBefore: [],
    twinsAfter: [],
    members: [],
    groups: [],
  };
  const arrays: [number, Record<string, unknown>, Record<string, unknown>[]][] =
    [];
  const expressions: (string | null)[] = [];
  const base: string[] = [];
  const declaration: unknown[] = [];
  /** V7: groups with a `derived`: [group occurrence, its active gate or -1, member names]. */
  const groupDerived: [number, number, string[]][] = [];
  /** L8: `if` gates: [gate, host pointer, condition, named keys, wanted result]. */
  const conditions: [
    number,
    string,
    Record<string, unknown>,
    string[],
    boolean,
  ][] = [];
  const add = (
    kind: number,
    pointer: string,
    key: string,
    up: number,
    d: number,
    expression: string | null,
    from: string,
  ) => {
    const id = g.count++;
    g.slot.push(id);
    g.pointer.push(pointer);
    g.key.push(key);
    g.kind.push(kind);
    g.parent.push(up);
    g.depth.push(d);
    g.children.push([]);
    g.childByKey.push(kind === OBJECT ? new Map() : null);
    g.defaults.push(undefined);
    g.groupDefault.push(null);
    g.flagOf.push(-1);
    g.owner.push(-1);
    g.ownGate.push(-1);
    g.branchGates.push(null);
    g.gated.push([]);
    g.template.push(null);
    g.prefix.push(null);
    g.memberGroups.push([]);
    g.inject.push(null);
    g.accept.push(0);
    g.ntype.push(-1);
    g.unset.push(undefined);
    g.twinsBefore.push(null);
    g.members.push(null);
    g.groups.push([]);
    g.twinsAfter.push(null);
    g.inactiveValue.push(undefined);
    g.hasInactiveValue.push(false);
    expressions.push(expression);
    base.push(from);
    declaration.push(undefined);
    return id;
  };
  const gate = (expression: unknown, owner: number, from: string) => {
    if (typeof expression !== 'string') unsupported(`active form at ${from}`);
    const flag = add(GATE, from, '', -1, 0, expression, from);
    g.owner[flag] = owner;
    return flag;
  };
  if (prefix !== '') compiling.set(schema, g);
  /** Schemas on the current property path: a reference reached again through properties is unsupported (R7). */
  const path = new Set<object>();
  const visit = (
    authored: Record<string, unknown>,
    pointer: string,
    key: string,
    up: number,
    d: number,
    branch: number,
  ) => {
    const node = resolveRef(authored, root);
    if (path.has(node))
      unsupported(`recursion through properties at ${pointer}`);
    path.add(node);
    try {
      visitResolved(node, pointer, key, up, d, branch);
    } finally {
      path.delete(node);
    }
  };
  const visitResolved = (
    node: Record<string, unknown>,
    pointer: string,
    key: string,
    up: number,
    d: number,
    branch: number,
  ) => {
    for (const k of Object.keys(node))
      if (
        !FIELD_KEYS.has(k) &&
        !(up < 0 && level === 0 && (k === '$defs' || k === 'definitions'))
      )
        unsupported(`keyword ${k} at ${pointer || '/'}`);
    const controls = (node.controls ?? {}) as Record<string, unknown>;
    for (const k of Object.keys(controls))
      if (
        k !== 'derived' &&
        k !== 'visible' &&
        k !== 'active' &&
        k !== 'injectTo' &&
        k !== 'unsetOnInactive' &&
        k !== 'inactiveValue' &&
        k !== 'discriminator'
      )
        unsupported(`control ${k} at ${pointer}`);
    if (
      controls.unsetOnInactive !== undefined &&
      typeof controls.unsetOnInactive !== 'boolean'
    )
      unsupported(`unsetOnInactive form at ${pointer}`);
    if (typeof controls.inactiveValue === 'function')
      unsupported(`inactiveValue resolver at ${pointer}`);
    // T1: normalize the declared types; T6: a container with no declared children, or `options.terminal`, is a value.
    const listed = Array.isArray(node.type) ? node.type : [node.type];
    let mask = 0;
    for (const t of listed) {
      const bits = typeof t === 'string' ? KIND_BITS[t] : undefined;
      if (bits === undefined)
        unsupported(`type ${String(t)} at ${pointer || '/'}`);
      mask |= bits;
    }
    if (node.nullable !== undefined && typeof node.nullable !== 'boolean')
      unsupported(`nullable form at ${pointer}`);
    if (node.nullable === true) mask |= K_NULL;
    const options = (node.options ?? {}) as Record<string, unknown>;
    for (const k of Object.keys(options))
      if (
        !(k === 'terminal' && typeof options.terminal === 'boolean') &&
        !(
          k === 'virtual' &&
          options.virtual !== null &&
          typeof options.virtual === 'object'
        )
      )
        unsupported(`option ${k} at ${pointer || '/'}`);
    const rest = mask & ~K_NULL || mask;
    const ntype = (rest & (rest - 1)) !== 0 ? NT_UNION : NODE_TYPE[rest];
    const routes =
      node.properties !== undefined ||
      node.oneOf !== undefined ||
      node.anyOf !== undefined ||
      node.allOf !== undefined ||
      node.items !== undefined;
    // A bare object or array (no declared children, not terminal) is a branch holding extras: Q1, not supported.
    // X3: a bare object is a branch object holding only extras; a bare array (ordered raw extras) is not built.
    const bareObject =
      !routes && options.terminal !== true && mask === K_OBJECT;
    // X5: a bare array is a branch array of ordered raw extras, with no field nodes.
    const bareArray = !routes && options.terminal !== true && mask === K_ARRAY;
    if (
      !routes &&
      !bareObject &&
      !bareArray &&
      options.terminal !== true &&
      (rest & (K_OBJECT | K_ARRAY)) !== 0
    )
      unsupported(`bare container at ${pointer || '/'}`);
    const kind = bareObject
      ? OBJECT
      : bareArray
        ? ARRAY
        : !routes || options.terminal === true
          ? LEAF
          : rest === K_OBJECT
            ? OBJECT
            : rest === K_ARRAY
              ? ARRAY
              : -1;
    if (kind < 0)
      unsupported(`children on a non-container type at ${pointer || '/'}`);
    if (kind !== LEAF && mask !== rest)
      unsupported(`nullable branch container at ${pointer || '/'}`);
    if (
      kind === LEAF &&
      (node.oneOf !== undefined ||
        node.anyOf !== undefined ||
        node.allOf !== undefined)
    )
      unsupported(`branches on a terminal at ${pointer || '/'}`);
    const disc = controls.discriminator;
    if (
      disc !== undefined &&
      (typeof disc !== 'string' ||
        kind !== OBJECT ||
        (node.properties as any)?.[disc] === undefined ||
        disc.includes('/'))
    )
      unsupported(`discriminator form at ${pointer || '/'}`);
    if (
      controls.injectTo !== undefined &&
      (typeof controls.injectTo !== 'function' || kind !== LEAF)
    )
      unsupported(`injectTo form at ${pointer}`);
    if (controls.derived !== undefined && typeof controls.derived !== 'string')
      unsupported(`derived form at ${pointer}`);
    if (controls.visible !== undefined && typeof controls.visible !== 'string')
      unsupported(`visible form at ${pointer}`);
    const derived = (controls.derived as string | undefined) ?? null;
    if (kind !== LEAF && (derived !== null || node.default !== undefined))
      unsupported(`derived or default on a container at ${pointer || '/'}`);
    if (derived !== null && node.default !== undefined)
      unsupported(`derived with default at ${pointer}`);
    if (kind === OBJECT && node.items !== undefined)
      unsupported(`items at ${pointer || '/'}`);
    if (
      kind === ARRAY &&
      (node.properties !== undefined ||
        node.oneOf !== undefined ||
        node.anyOf !== undefined ||
        node.allOf !== undefined)
    )
      unsupported(`properties at ${pointer}`);
    if (up < 0 && controls.active !== undefined)
      unsupported('active on the root');
    // Probe 6c A5 (MODEL 245: a default fills when its field appears at an empty place; the model names no exception for
    // a template root): a scalar default at an item template root is taken; a derived there stays unsupported.
    if (up < 0 && derived !== null)
      unsupported(`derived on an item template root at ${pointer}`);
    // One address, one node type: declarations of one name with the same type are one field (MODEL Selection).
    const twins = up >= 0 ? (g.childByKey[up]!.get(key) ?? []) : [];
    const twin = twins.find((t) => g.ntype[t] === ntype);
    if (twin !== undefined) {
      if (!isDeepStrictEqual(declaration[twin], node))
        unsupported(`differing declarations of one type at ${pointer}`);
      const gates = g.branchGates[twin];
      if (gates !== null) {
        if (branch < 0) g.branchGates[twin] = null;
        else gates.push(branch);
      }
      if (branch >= 0) g.gated[branch].push(twin);
      return;
    }
    if (
      twins.length &&
      (branch < 0 || twins.some((t) => g.branchGates[t] === null))
    )
      unsupported(`ungated shapes of different types at ${pointer}`);
    const id = add(kind, pointer, key, up, d, derived, pointer);
    if (twins.length) g.slot[id] = g.slot[twins[0]];
    declaration[id] = node;
    g.ntype[id] = ntype;
    g.unset[id] = controls.unsetOnInactive as boolean | undefined;
    if ('inactiveValue' in controls) {
      g.hasInactiveValue[id] = true;
      g.inactiveValue[id] = copyValue(controls.inactiveValue);
    }
    if (kind === LEAF) g.accept[id] = mask;
    if (d > g.maxDepth) g.maxDepth = d;
    g.byPointer.set(pointer, [...(g.byPointer.get(pointer) ?? []), id]);
    if (up >= 0) {
      g.children[up].push(id);
      g.childByKey[up]!.set(key, [...twins, id]);
    }
    if (branch >= 0) {
      g.branchGates[id] = [branch];
      g.gated[branch].push(id);
    }
    if (node.default !== undefined) g.defaults[id] = node.default;
    if (typeof controls.injectTo === 'function')
      g.inject[id] = controls.injectTo as Graph['inject'][number];
    if (typeof controls.visible === 'string') {
      const flag = add(FLAG, pointer, '', -1, 0, controls.visible, pointer);
      g.flagOf[id] = flag;
      g.owner[flag] = id;
    }
    if (controls.active !== undefined) {
      const flag = gate(controls.active, id, pointer);
      g.ownGate[id] = flag;
      g.gated[flag].push(id);
    }
    if (kind === OBJECT) {
      const props = (node.properties ?? {}) as Record<
        string,
        Record<string, unknown>
      >;
      for (const name of Object.keys(props))
        visit(props[name], `${pointer}/${name}`, name, id, d + 1, -1);
      // V1: virtual groups follow the real properties; members are this object's declared children.
      const groups = (options.virtual ?? {}) as Record<
        string,
        Record<string, unknown>
      >;
      for (const name of Object.keys(groups)) {
        const group = groups[name];
        if (
          Object.keys(group).some((k) => k !== 'fields' && k !== 'controls') ||
          !Array.isArray(group.fields) ||
          g.childByKey[id]!.has(name)
        )
          unsupported(`virtual group form at ${pointer}/${name}`);
        for (const f of group.fields as unknown[])
          if (typeof f !== 'string' || !(f in props))
            unsupported(`virtual member ${String(f)} at ${pointer}/${name}`);
        const gc = (group.controls ?? {}) as Record<string, unknown>;
        for (const k of Object.keys(gc))
          if (
            k !== 'active' &&
            k !== 'default' &&
            k !== 'derived' &&
            k !== 'injectTo'
          )
            unsupported(`virtual group control ${k} at ${pointer}/${name}`);
        if (gc.derived !== undefined && typeof gc.derived !== 'string')
          unsupported(`virtual group derived form at ${pointer}/${name}`);
        if (gc.injectTo !== undefined && typeof gc.injectTo !== 'function')
          unsupported(`virtual group injectTo form at ${pointer}/${name}`);
        if (
          gc.default !== undefined &&
          (!Array.isArray(gc.default) ||
            gc.default.length !== (group.fields as unknown[]).length)
        )
          unsupported(`virtual group default shape at ${pointer}/${name}`);
        // V7: the group's `derived` compiles on the group occurrence and is moved into its members after compilation.
        const v = add(
          VIRTUAL,
          `${pointer}/${name}`,
          name,
          id,
          d + 1,
          (gc.derived as string | undefined) ?? null,
          `${pointer}/${name}`,
        );
        // V4, V5: the group's active is a gate resolved from the group's address; its default binds per member.
        const groupGate =
          gc.active === undefined
            ? -1
            : gate(gc.active, v, `${pointer}/${name}`);
        // V6: the group node's own liveness follows its active (owner's decision on Q4).
        if (groupGate >= 0)
          ((g.ownGate[v] = groupGate), g.gated[groupGate].push(v));
        if (gc.injectTo !== undefined)
          g.inject[v] = gc.injectTo as (
            value: unknown,
            context: unknown,
          ) => unknown;
        if (gc.derived !== undefined)
          groupDerived.push([v, groupGate, (group.fields as string[]).slice()]);
        for (const f of group.fields as string[])
          for (const member of g.childByKey[id]!.get(f)!)
            g.memberGroups[member].push(v);
        if (gc.default !== undefined)
          (group.fields as string[]).forEach((f, i) => {
            for (const member of g.childByKey[id]!.get(f)!) {
              if (g.groupDefault[member] !== null)
                unsupported(`two group defaults for ${pointer}/${f}`);
              g.groupDefault[member] = [
                groupGate,
                copyValue((gc.default as unknown[])[i]),
              ];
            }
          });
        g.members[v] = [...(group.fields as string[])];
        g.groups[id].push(v);
        g.childByKey[id]!.set(name, [v]);
        g.byPointer.set(`${pointer}/${name}`, [v]);
      }
      // Fragments in declaration order (MODEL line 70): allOf [1,i], then oneOf [3,i], anyOf [4,i] (G2).
      if (
        (node.then !== undefined || node.else !== undefined) &&
        node.if === undefined
      )
        unsupported(`then or else without if at ${pointer || '/'}`);
      const cond = node.if as Record<string, unknown> | undefined;
      let names: string[] = [];
      if (cond !== undefined) {
        if (cond === null || typeof cond !== 'object' || Array.isArray(cond))
          unsupported(`if form at ${pointer || '/'}`);
        for (const k of Object.keys(cond))
          if (k !== 'properties' && k !== 'required')
            unsupported(`whole-host if at ${pointer || '/'}`);
        const required = (cond.required ?? []) as unknown[];
        if (
          !Array.isArray(required) ||
          required.some((r) => typeof r !== 'string')
        )
          unsupported(`if required form at ${pointer || '/'}`);
        names = [
          ...new Set([
            ...Object.keys((cond.properties ?? {}) as object),
            ...(required as string[]),
          ]),
        ];
      }
      for (const keyword of ['allOf', 'then', 'else', 'oneOf', 'anyOf']) {
        const listed = node[keyword];
        if (listed === undefined) continue;
        const entries =
          keyword === 'then' || keyword === 'else' ? [listed] : listed;
        if (!Array.isArray(entries))
          unsupported(`${keyword} form at ${pointer || '/'}`);
        for (const entry of entries as Record<string, unknown>[]) {
          if (keyword === 'then' || keyword === 'else') {
            if (
              entry === null ||
              typeof entry !== 'object' ||
              Object.keys(entry).some((k) => k !== 'properties')
            )
              unsupported(`${keyword} form at ${pointer || '/'}`);
            const flag = add(GATE, pointer, '', -1, 0, null, pointer);
            g.owner[flag] = id;
            conditions.push([flag, pointer, cond!, names, keyword === 'then']);
            const props = (entry.properties ?? {}) as Record<
              string,
              Record<string, unknown>
            >;
            for (const name of Object.keys(props))
              visit(props[name], `${pointer}/${name}`, name, id, d + 1, flag);
            continue;
          }
          for (const k of Object.keys(entry))
            if (!BRANCH_KEYS.has(k))
              unsupported(`branch keyword ${k} at ${pointer || '/'}`);
          const bc = (entry.controls ?? {}) as Record<string, unknown>;
          for (const k of Object.keys(bc))
            if (k !== 'active')
              unsupported(`branch control ${k} at ${pointer || '/'}`);
          // G1: a discriminator tag gates its union branch by `./k === tag` (any enum tag), AND-ed with the branch's
          // own active; the tag copy is not a declaration of the field (MODEL line 110). An untagged branch keeps
          // only its own gate; a branch without a gate is always on (a plain disjunction selects nothing by itself).
          let condition = bc.active as string | undefined;
          if (condition !== undefined && typeof condition !== 'string')
            unsupported(`active form at ${pointer || '/'}`);
          const props = (entry.properties ?? {}) as Record<
            string,
            Record<string, unknown>
          >;
          const tag =
            disc !== undefined && keyword !== 'allOf'
              ? props[disc as string]
              : undefined;
          if (tag !== undefined) {
            for (const k of Object.keys(tag))
              if (k !== 'const' && k !== 'enum' && k !== 'type')
                unsupported(`tag keyword ${k} at ${pointer || '/'}`);
            const tags =
              'const' in tag
                ? [tag.const]
                : Array.isArray(tag.enum)
                  ? tag.enum
                  : unsupported(`tag form at ${pointer || '/'}`);
            for (const t of tags)
              if (
                t !== null &&
                typeof t !== 'string' &&
                typeof t !== 'number' &&
                typeof t !== 'boolean'
              )
                unsupported(`tag value at ${pointer || '/'}`);
            for (const t of tags)
              if (typeof t === 'string' && /[\\'"]/.test(t))
                unsupported(`tag text at ${pointer || '/'}`);
            const test = tags.length
              ? tags
                  .map(
                    (t) =>
                      `./${disc} === ${typeof t === 'string' ? JSON.stringify(t) : String(t)}`,
                  )
                  .join(' || ')
              : 'false';
            condition =
              condition === undefined ? test : `(${test}) && (${condition})`;
          }
          const flag =
            condition === undefined ? -1 : gate(condition, id, pointer);
          for (const name of Object.keys(props))
            if (props[name] !== tag)
              visit(props[name], `${pointer}/${name}`, name, id, d + 1, flag);
        }
      }
    } else if (kind === ARRAY && !bareArray) {
      // T1: the fixed prefix (`prefixItems`, or a legacy array-valued `items`) and the tail template.
      const legacy = Array.isArray(node.items);
      if (legacy && node.prefixItems !== undefined)
        unsupported(`prefixItems with array items at ${pointer}`);
      if (!legacy && node.additionalItems !== undefined)
        unsupported(`additionalItems without array items at ${pointer}`);
      const prefixList = (
        legacy ? node.items : (node.prefixItems ?? [])
      ) as unknown[];
      if (!Array.isArray(prefixList))
        unsupported(`prefixItems form at ${pointer}`);
      const tail = legacy ? node.additionalItems : node.items;
      if (tail === undefined || tail === true)
        unsupported(
          `a tuple without a tail template (raw extras) at ${pointer}`,
        );
      const items = resolveRef(tail as Record<string, unknown>, root);
      if (items === null || typeof items !== 'object' || Array.isArray(items))
        unsupported(`array items form at ${pointer}`);
      const pre = prefixList.map((x) =>
        resolveRef(x as Record<string, unknown>, root),
      );
      for (const x of pre)
        if (x === null || typeof x !== 'object' || Array.isArray(x))
          unsupported(`prefix item form at ${pointer}`);
      arrays.push([id, items, pre]);
      if (d + 1 > g.maxDepth) g.maxDepth = d + 1;
    }
  };
  visit(schema, prefix, '', -1, 0, -1);
  for (const byKey of g.childByKey)
    if (byKey)
      for (const list of byKey.values())
        if (list.length > 1)
          for (let i = 0; i < list.length; i++) {
            if (i > 0) g.twinsBefore[list[i]] = list.slice(0, i);
            if (i < list.length - 1) g.twinsAfter[list[i]] = list.slice(i + 1);
          }
  const contextIds = new Map<string, number>();
  const declared = g.count;
  for (let id = 0; id < declared; id++) {
    g.formula.push(null);
    g.reads.push([]);
  }
  /** An enclosing id read by this template, as its local index count + e (MODEL Templates, R1). */
  const external = (e: number) => {
    let at = g.externals.indexOf(e);
    if (at < 0) at = g.externals.push(e) - 1;
    return declared + at;
  };
  /** Resolve an absolute pointer or a context name in this graph, else through the enclosing graph. */
  const locate = (abs: string, context: string | null): number => {
    if (context !== null) {
      if (outer) return external(outer(abs, context));
      let slot = contextIds.get(context);
      if (slot === undefined) {
        slot = add(CONTEXT, '', context, -1, 0, null, '');
        contextIds.set(context, slot);
        g.contextSlots.push([context, slot]);
        g.formula.push(null);
        g.reads.push([]);
      }
      return slot;
    }
    if ((g.byPointer.get(abs) ?? []).some((t) => g.kind[t] === VIRTUAL))
      return locate('', ABSENT);
    const targets = (g.byPointer.get(abs) ?? []).filter(
      (t) => g.kind[t] === LEAF || g.kind[t] === OBJECT || g.kind[t] === ARRAY,
    );
    if (targets.length === 1) return targets[0];
    if (targets.length === 0 && outer && !(abs + '/').startsWith(prefix + '/'))
      return external(outer(abs, null));
    return unsupported(`pointer ${abs}`);
  };
  for (let id = 0; id < declared; id++) {
    const source = expressions[id];
    if (source === null) continue;
    const from = base[id];
    const { evaluate, reads } = compileExpression(source, (ptr) => {
      if (ptr.startsWith('@')) {
        if (
          !ptr.startsWith('@.') ||
          ptr.length < 3 ||
          ptr.slice(2).includes('.') ||
          ptr.includes('/')
        )
          unsupported(`context pointer ${ptr}`);
        return locate('', ptr.slice(2));
      }
      return locate(resolvePointer(from, ptr), null);
    });
    g.formula[id] = evaluate;
    g.reads[id] = reads;
  }
  // V7: each member's formula selects the group's element while the group's active holds, else its own formula.
  for (const [v, gateId, names] of groupDerived) {
    const groupFormula = g.formula[v]!;
    const groupReads = g.reads[v];
    g.formula[v] = null;
    g.reads[v] = [];
    names.forEach((name, i) => {
      for (const member of g.childByKey[g.parent[v]]!.get(name)!) {
        if (g.kind[member] !== LEAF)
          unsupported(
            `a group derived for a container member at ${g.pointer[member]}`,
          );
        if (g.defaults[member] !== undefined)
          unsupported(
            `a group derived for a member with a default at ${g.pointer[member]}`,
          );
        const own = g.formula[member];
        const reads = [
          ...new Set([
            ...g.reads[member],
            ...groupReads,
            ...(gateId >= 0 ? [gateId] : []),
          ]),
        ];
        g.formula[member] = (view: unknown[]) => {
          if (gateId < 0 || view[gateId] === true) {
            const tuple = groupFormula(view);
            if (!Array.isArray(tuple) || tuple.length !== names.length)
              throw new Error('group derived shape');
            return tuple[i];
          }
          return own === null ? undefined : own(view);
        };
        g.reads[member] = reads;
      }
    });
  }
  // L8: an `if` gate reads the paths its condition names and passes their present values to the predicate.
  for (const [flag, host, cond, names, want] of conditions) {
    const reads = names.map((n) =>
      locate(resolvePointer(host, `./${n}`), null),
    );
    const unique = [...new Set(reads)];
    g.reads[flag] = unique;
    g.formula[flag] = (v: unknown[]) => {
      const x: Record<string, unknown> = {};
      for (let i = 0; i < names.length; i++)
        if (v[reads[i]] !== undefined) x[names[i]] = v[reads[i]];
      const result = conditionPredicate(cond, x);
      return want ? result === true : result === false;
    };
  }
  // Item templates compile once, after this graph's own reads (they may add context slots to the form).
  // R7: a template already being compiled is a back edge; it must not read outside itself.
  for (const [id, items, pre] of arrays) {
    const back = compiling.get(items);
    if (back !== undefined && back.externals.length)
      unsupported(
        `recursive template reading outside itself at ${g.pointer[id]}`,
      );
    g.template[id] =
      back ??
      compileGraph(
        items,
        `${g.pointer[id]}/*`,
        level + 1,
        locate,
        root,
        compiling,
      );
    if (pre.length)
      g.prefix[id] = pre.map((x, i) => {
        if (compiling.has(x))
          unsupported(`a recursive prefix template at ${g.pointer[id]}/${i}`);
        return compileGraph(
          x,
          `${g.pointer[id]}/${i}`,
          level + 1,
          locate,
          root,
          compiling,
        );
      });
  }
  if (prefix !== '') compiling.delete(schema);
  return g;
}
