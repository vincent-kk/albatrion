/** Transcribes `models/Checks/Blueprint/Contract`: compile a schema document into a program. */
import {
  type Address,
  type Fields,
  KINDS,
  type Raw,
  fieldsOf,
  isArray,
  isObject,
  isSameValue,
  keyOf,
  readAt,
  readKey,
} from './algebra';
import {
  type InjectFunction,
  compileActive,
  compileDerived,
  compileInject,
} from './controls';
import type { Site } from './graph';
import type { Conversions } from './interpretation';
import type { Declaration, Program } from './program';

/** Decide an `if` schema against a published value. */
export type Validator = (schema: Raw, document: Raw) => (value: Raw) => boolean;
/** What a host supplies beside the document. */
export interface Host {
  readonly conversions: Conversions;
  /** Omit it to compile a document without its `if` conditions. */
  readonly validator?: Validator;
  /** Data that `@` reads. */
  readonly context?: Raw;
  /** Most fields a layout may hold. */
  readonly fuel?: number;
}
/** Decide a guard at one occurrence. */
type Gate = (output: Raw, path: Address) => boolean;
/** Same-address declarations, some of them behind guards. */
type Part =
  | { readonly type: 'site'; readonly site: Site }
  | { readonly type: 'all'; readonly parts: readonly Part[] }
  | {
      readonly type: 'when';
      readonly gate: Gate;
      readonly yes: Part;
      readonly no: Part;
    };
/** A part with the declarations that need no guard. */
interface Plan {
  readonly part: Part;
  readonly fixed: readonly Site[];
}
/** One schema declaration. */
interface SchemaNode {
  readonly source: Fields;
  /** The declaration's references, target first, then itself. */
  readonly chain: readonly string[];
  readonly properties: readonly (readonly [string, string])[];
  readonly prefixItems: readonly string[];
  readonly items: string | undefined;
}
/** A `controls.fields` entry applied to one direct child. */
interface OwnerControl {
  readonly target: string;
  readonly pointer: string;
  readonly controls: Fields;
}

const NOTHING: Part = { type: 'all', parts: [] };
const SCHEMA_MAPS = ['properties', '$defs', 'definitions'];
const SCHEMA_LISTS = ['prefixItems', 'allOf', 'anyOf', 'oneOf'];
const SCHEMA_SLOTS = ['then', 'else', 'items'];

/** Collect every schema position that can contribute declarations. */
function collectSchemas(document: Raw): Map<string, Fields> {
  const found = new Map<string, Fields>();
  const visit = (path: Address, schema: Raw): void => {
    if (!isObject(schema)) return;
    found.set(keyOf(path), schema);
    for (const [key, value] of Object.entries(schema)) {
      const isMap = SCHEMA_MAPS.includes(key) && isObject(value);
      if (isMap)
        for (const [name, child] of Object.entries(value))
          visit([...path, key, name], child);
      if (SCHEMA_LISTS.includes(key) && isArray(value))
        value.forEach((child, index) => visit([...path, key, index], child));
      if (SCHEMA_SLOTS.includes(key)) visit([...path, key], value);
    }
  };
  visit([], document);
  return found;
}

/** Resolve a local reference to a declaration. */
function resolveReference(document: Raw, reference: Raw): string {
  if (typeof reference !== 'string' || !/^#(\/|$)/.test(reference))
    throw new Error(
      'wave reference: unsupported reference ' + String(reference),
    );
  const names = reference
    .slice(2)
    .split('/')
    .filter((name) => reference.length > 2 || name !== '')
    .map((name) =>
      decodeURIComponent(name).replace(/~1/g, '/').replace(/~0/g, '~'),
    );
  let value = document;
  const path = names.map((name) => {
    const step = isArray(value) ? Number(name) : name;
    value = readAt(value, [step]);
    return step;
  });
  return keyOf(path);
}

/** Link declarations to their references, children and discriminators. */
function linkSchemas(
  document: Raw,
  schemas: ReadonlyMap<string, Fields>,
): Map<string, SchemaNode> {
  const nodes = new Map<string, SchemaNode>();
  for (const [pointer, source] of schemas) {
    const chain: string[] = [];
    let next: string | undefined = pointer;
    while (next !== undefined) {
      const schema: Fields | undefined = schemas.get(next);
      if (schema === undefined || chain.includes(next))
        throw new Error('wave reference: unresolved reference at ' + pointer);
      chain.unshift(next);
      const reference: Raw = readKey(schema, '$ref');
      next =
        reference === undefined
          ? undefined
          : resolveReference(document, reference);
    }
    const base = JSON.parse(pointer) as Address;
    const isTerminal =
      fieldsOf(readKey(source, 'options'))['terminal'] === true;
    const items = readKey(source, 'items');
    nodes.set(pointer, {
      source,
      chain,
      properties: isTerminal
        ? []
        : Object.keys(fieldsOf(readKey(source, 'properties'))).map((name) => [
            name,
            keyOf([...base, 'properties', name]),
          ]),
      prefixItems:
        isTerminal || !isArray(source['prefixItems'])
          ? []
          : source['prefixItems'].map((_, index) =>
              keyOf([...base, 'prefixItems', index]),
            ),
      items:
        isTerminal || !isObject(items) ? undefined : keyOf([...base, 'items']),
    });
  }
  for (const [pointer, node] of [...nodes]) {
    const tag = fieldsOf(readKey(node.source, 'controls'))['discriminator'];
    if (typeof tag !== 'string') continue;
    if (node.properties.some(([name]) => name === tag)) continue;
    const exposed = keyOf([
      ...(JSON.parse(pointer) as Address),
      'controls',
      'discriminator',
    ]);
    nodes.set(exposed, {
      source: {},
      chain: [exposed],
      properties: [],
      prefixItems: [],
      items: undefined,
    });
    nodes.set(pointer, {
      ...node,
      properties: [...node.properties, [tag, exposed]],
    });
  }
  return nodes;
}

/** Read the scalar tags that select one branch. */
function readLabels(
  nodes: ReadonlyMap<string, SchemaNode>,
  branch: string,
  tag: string,
): readonly Raw[] {
  const offered = nodes
    .get(branch)!
    .chain.flatMap((pointer) =>
      nodes
        .get(pointer)!
        .properties.filter(([name]) => name === tag)
        .map(([, child]) => child),
    )
    .flatMap((child) => nodes.get(child)!.chain)
    .flatMap((pointer): (readonly Raw[])[] => {
      const { source } = nodes.get(pointer)!;
      const constant = readKey(source, 'const');
      const values = readKey(source, 'enum');
      return [
        ...(constant === undefined ? [] : [[constant]]),
        ...(isArray(values) ? [values] : []),
      ];
    });
  if (offered.length !== 1)
    throw new Error('wave reference: expected one tag list at ' + branch);
  return offered[0]!;
}

/** Collect the grouped controls an owner gives to its direct children. */
function collectOwnerControls(
  nodes: ReadonlyMap<string, SchemaNode>,
): OwnerControl[] {
  const found: OwnerControl[] = [];
  for (const [pointer, { source, properties }] of nodes) {
    const groups = fieldsOf(readKey(source, 'controls'))['fields'];
    if (!isArray(groups)) continue;
    groups.forEach((group, index) => {
      const { targets, controls } = fieldsOf(group);
      for (const name of isArray(targets) ? targets : []) {
        const child = properties.find(([property]) => property === name);
        if (child === undefined)
          throw new Error('wave reference: unknown target ' + String(name));
        found.push({
          target: child[1],
          pointer: keyOf([
            ...(JSON.parse(pointer) as Address),
            'controls',
            'fields',
            index,
            'controls',
          ]),
          controls: fieldsOf(controls),
        });
      }
    });
  }
  return found;
}

/** Extend the precedence of a site by its place in an enclosing declaration. */
const under = (rank: readonly number[], site: Site): Site => ({
  pointer: site.pointer,
  rank: [...rank, ...site.rank],
});
/** Extend the precedence of a whole part. */
function placeUnder(rank: readonly number[], part: Part): Part {
  if (part.type === 'site')
    return { type: 'site', site: under(rank, part.site) };
  if (part.type === 'all')
    return {
      type: 'all',
      parts: part.parts.map((child) => placeUnder(rank, child)),
    };
  return {
    ...part,
    yes: placeUnder(rank, part.yes),
    no: placeUnder(rank, part.no),
  };
}
/** List the declarations of a part whose guards hold. */
function selectSites(part: Part, output: Raw, path: Address): readonly Site[] {
  if (part.type === 'site') return [part.site];
  if (part.type === 'all')
    return part.parts.flatMap((child) => selectSites(child, output, path));
  return selectSites(
    part.gate(output, path) ? part.yes : part.no,
    output,
    path,
  );
}

/** Collect the declarations of a part that stand outside every guard. */
const plainSites = (part: Part): readonly Site[] => {
  if (part.type === 'site') return [part.site];
  return part.type === 'all' ? part.parts.flatMap(plainSites) : [];
};

/**
 * Compile a schema document.
 * @param document - Schema with functions in `controls.inject`.
 * @param host - Conversions, the condition validator and the context.
 * @returns The program that every operation of a form uses.
 */
export function compileBlueprint(document: Raw, host: Host): Program {
  const nodes = linkSchemas(document, collectSchemas(document));
  const ownerControls = collectOwnerControls(nodes);
  const controlsOf = (pointer: string): Fields =>
    fieldsOf(readKey(nodes.get(pointer)!.source, 'controls'));
  const gateOf = (controls: Fields, isOwner: boolean): Gate[] =>
    controls['active'] === undefined
      ? []
      : [compileActive(controls['active'], isOwner, host.context)];
  const guardsOf = (pointer: string): Gate[] =>
    nodes
      .get(pointer)!
      .chain.flatMap((site) => gateOf(controlsOf(site), false));

  const plans = new Map<string, Plan>();
  const planning = new Set<string>();
  const planOf = (pointer: string): Plan => {
    const known = plans.get(pointer);
    if (known !== undefined) return known;
    if (planning.has(pointer))
      throw new Error(
        'wave reference: cyclic in-place expansion at ' + pointer,
      );
    planning.add(pointer);
    const blocks = nodes.get(pointer)!.chain.map(planBlock);
    const plan: Plan = {
      part: { type: 'all', parts: blocks.map(({ part }) => part) },
      fixed: blocks.flatMap(({ fixed }) => fixed),
    };
    planning.delete(pointer);
    plans.set(pointer, plan);
    return plan;
  };
  const planFragment = (rank: readonly number[], pointer: string): Plan => {
    const local = planOf(pointer);
    const guards = guardsOf(pointer);
    const part = placeUnder(rank, local.part);
    return {
      part:
        guards.length === 0
          ? part
          : { type: 'when', gate: allGates(guards), yes: part, no: NOTHING },
      fixed: local.fixed.map((site) => under(rank, site)),
    };
  };
  const planBlock = (pointer: string): Plan => {
    const { source } = nodes.get(pointer)!;
    const base = JSON.parse(pointer) as Address;
    const own: Site = { pointer, rank: [] };
    const parts: Part[] = [{ type: 'site', site: own }];
    const fixed: Site[] = [own];
    for (const [key, value] of Object.entries(source)) {
      if (key === 'if' && host.validator !== undefined) {
        const arm = (name: string, order: number): Part =>
          isObject(source[name])
            ? planFragment([2, order], keyOf([...base, name])).part
            : NOTHING;
        const test = host.validator(value, document);
        parts.push({
          type: 'when',
          gate: (output, path) => test(readAt(output, path)),
          yes: arm('then', 0),
          no: arm('else', 1),
        });
      }
      if (!isArray(value)) continue;
      if (key === 'allOf')
        value.forEach((_, index) => {
          const plan = planFragment([1, index], keyOf([...base, key, index]));
          parts.push(plan.part);
          fixed.push(...plan.fixed);
        });
      if (key === 'oneOf' || key === 'anyOf') {
        const branches = value.map((_, index) => keyOf([...base, key, index]));
        const gates = branchGates(
          branches,
          controlsOf(pointer)['discriminator'],
        );
        branches.forEach((branch, index) =>
          parts.push({
            type: 'when',
            gate: gates[index]!,
            yes: planFragment([key === 'oneOf' ? 3 : 4, index], branch).part,
            no: NOTHING,
          }),
        );
      }
    }
    return { part: { type: 'all', parts }, fixed };
  };
  const branchGates = (branches: readonly string[], tag: Raw): Gate[] => {
    if (typeof tag !== 'string') {
      const isConditional = branches.every((branch) => {
        const chain = nodes.get(branch)!.chain.map((site) => nodes.get(site)!);
        return (
          chain.some(({ source }) => source['if'] !== undefined) ||
          guardsOf(branch).length > 0
        );
      });
      if (!isConditional)
        throw new Error('wave reference: a choice needs a guard or a tag');
      return branches.map(() => () => true);
    }
    return branches.map((branch) => {
      const labels = readLabels(nodes, branch, tag);
      return (output, path) => {
        const value = readAt(output, [...path, tag]);
        return labels.some((label) => isSameValue(label, value));
      };
    });
  };
  for (const pointer of nodes.keys()) planOf(pointer);

  const declarations = new Map<string, Declaration>();
  for (const [pointer, { source }] of nodes)
    declarations.set(
      pointer,
      declare(source, controlsOf(pointer), false, host.context),
    );
  for (const { pointer, controls } of ownerControls)
    declarations.set(pointer, declare({}, controls, true, host.context));
  const providersOf = (site: Site): Site[] =>
    ownerControls
      .filter(({ target }) => target === site.pointer)
      .filter(({ pointer }) => isProvider(declarations.get(pointer)!))
      .map(({ pointer }) => ({ pointer, rank: site.rank.slice(0, -2) }));
  const edgeGates = new Map(
    [...nodes.keys()].map((pointer) => [
      pointer,
      [
        ...ownerControls
          .filter(({ target }) => target === pointer)
          .flatMap(({ controls }) => gateOf(controls, true)),
        ...guardsOf(pointer),
      ],
    ]),
  );
  const root: Site = { pointer: keyOf([]), rank: [] };

  return {
    conversions: host.conversions,
    fuel: host.fuel ?? 10_000,
    declaration: (pointer) => declarations.get(pointer)!,
    options: (sites) => {
      const last = (name: string): Raw =>
        sites
          .map(
            ({ pointer }) =>
              fieldsOf(fieldsOf(nodes.get(pointer)?.source)['options'])[name],
          )
          .filter((value) => typeof value === 'boolean')
          .pop();
      return {
        omitEmpty: last('omitEmpty') as boolean | undefined,
        omitTrailingEmpty: last('omitTrailingEmpty') === true,
        terminal: last('terminal') === true,
      };
    },
    graph: {
      roots: [root],
      properties: (site) =>
        (nodes.get(site.pointer)?.properties ?? []).map(
          ([name, pointer], index) =>
            [name, { pointer, rank: [...site.rank, 0, index] }] as const,
        ),
      items: (site, index) => {
        const node = nodes.get(site.pointer);
        const isPrefix = index < (node?.prefixItems.length ?? 0);
        const pointer = isPrefix ? node!.prefixItems[index] : node?.items;
        return pointer === undefined
          ? []
          : [{ pointer, rank: [...site.rank, 0, isPrefix ? index : 0] }];
      },
      expand: (output, path, site) => [
        ...providersOf(site),
        ...selectSites(planOf(site.pointer).part, output, path).map(
          (selected) => under(site.rank, selected),
        ),
      ],
      enabled: (output, path, site) =>
        allGates(edgeGates.get(site.pointer)!)(output, path),
      fixed: (site) => [
        ...providersOf(site),
        ...planOf(site.pointer).fixed.map((fixed) => under(site.rank, fixed)),
      ],
      unguarded: (site) =>
        edgeGates.get(site.pointer)!.length > 0
          ? undefined
          : [
              ...providersOf(site),
              ...plainSites(planOf(site.pointer).part).map((plain) =>
                under(site.rank, plain),
              ),
            ],
    },
  };
}
/** Every guard must hold. */
const allGates =
  (gates: readonly Gate[]): Gate =>
  (output, path) =>
    gates.every((gate) => gate(output, path));
/** Tell whether a grouped control supplies more than a guard. */
const isProvider = ({ fallback, formula, handler }: Declaration): boolean =>
  fallback !== undefined || formula !== undefined || handler !== undefined;

/** Read what one declaration contributes to its field. */
function declare(
  source: Fields,
  controls: Fields,
  isOwner: boolean,
  context: Raw,
): Declaration {
  const { type } = source;
  const kinds = type === undefined ? KINDS : isArray(type) ? type : [type];
  const allows = new Set(
    kinds.map((kind) => (kind === 'integer' ? 'number' : String(kind))),
  );
  if (source['nullable'] === true) allows.add('null');
  const { derived, inject } = controls;
  return {
    allows,
    fallback:
      controls['default'] === undefined
        ? source['default']
        : controls['default'],
    formula:
      derived === undefined
        ? undefined
        : compileDerived(derived, isOwner, context),
    handler:
      typeof inject === 'function'
        ? compileInject(inject as InjectFunction, isOwner, context)
        : undefined,
  };
}
