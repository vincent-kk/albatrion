/** Transcribes `Form/Program.lean`, `Integrated/Observation.lean` and `Tree`: one wave. */
import {
  type Address,
  type Mask,
  NO_FIELDS,
  type Raw,
  adaptClaim,
  compareLists,
  fieldsOf,
  fill,
  isObject,
  isSameValue,
  keyOf,
  mix,
  modify,
  overlay,
  positionsOf,
  readAt,
  readKey,
  supportOf,
  writeAt,
} from './algebra';
import { effectiveDefault } from './defaults';
import {
  type Change,
  type Extras,
  type Names,
  type Parts,
  attachExtras,
  liveNames,
  prune,
  putChange,
  remember,
} from './extras';
import {
  type Graph,
  type Layout,
  type Site,
  expandLayout,
  fixedTargetsOf,
  initialSitesAt,
  isLive,
  isSameLayout,
  namesOf,
  sitesAt,
  targetsOf,
} from './graph';
import {
  type Conversions,
  type Interpretation,
  readBranch,
  readField,
  startField,
} from './interpretation';
import { type OptionsAt, type OutputOptions, projectOutput } from './output';

/** Read another field as this wave published it at its start. */
export type ReadPublic = (path: Address) => Raw;
/** A derived formula at one occurrence. */
export interface Formula {
  readonly sources: readonly Address[];
  readonly evaluate: (values: readonly Raw[]) => Raw;
}
/** One entry a handler returned: decoded names from the root, not yet typed as keys or indices. */
export interface HandlerEntry {
  readonly names: readonly string[];
  readonly value: Raw;
}
/** An inject handler at one occurrence. Its entries keep their return order. */
export type Handler = (value: Raw, reading: Reading) => readonly HandlerEntry[];
/** What one declaration contributes. */
export interface Declaration {
  readonly allows: ReadonlySet<string>;
  readonly fallback: Raw;
  readonly formula: ((path: Address) => Formula) | undefined;
  readonly handler: ((path: Address) => Handler) | undefined;
}
/** A compiled form. */
export interface Program {
  readonly graph: Graph;
  readonly conversions: Conversions;
  readonly declaration: (pointer: string) => Declaration;
  readonly options: (sites: readonly Site[]) => OutputOptions;
  readonly fuel: number;
}

/** The observation that last triggered a rule. */
interface Observation {
  readonly pointer: string;
  readonly values: readonly Raw[];
}
/** The last observations by field. */
export type Observations = ReadonlyMap<string, Observation>;
/** Protected descendants of a held field. */
type Interior = (key: string, path: Address) => boolean;
/** Everything a form keeps between waves. */
export interface State {
  readonly root: Raw;
  readonly extras: Extras;
  readonly layout: Layout;
  /** Fields whose value is protected until this input settles. */
  readonly held: ReadonlySet<string>;
  readonly interior: Interior;
  readonly derived: Observations;
  readonly injected: Observations;
}

/** The last declaration that supplies a keyword wins. */
const pickLast = <Value>(
  sites: readonly Site[] | undefined,
  offer: (site: Site) => Value | undefined,
): Value | undefined =>
  sites
    ?.map(offer)
    .filter((value) => value !== undefined)
    .pop();

/** The reading rule of a field under the declarations applied to it. */
export function ruleAt(
  program: Program,
  layout: Layout | undefined,
  path: Address,
): Interpretation {
  const sites =
    layout === undefined
      ? initialSitesAt(program.graph, path)
      : (sitesAt(layout, path) ?? []);
  return {
    ...program.conversions,
    allows: (kind) =>
      sites.every(({ pointer }) =>
        program.declaration(pointer).allows.has(kind),
      ),
  };
}
/** The effective default of a field. */
export const fallbackAt = (
  program: Program,
  layout: Layout,
  path: Address,
): Raw =>
  pickLast(
    sitesAt(layout, path),
    ({ pointer }) => program.declaration(pointer).fallback,
  );

/** The output options at an address; before any layout exists, those of the unconditional declarations. */
export const optionsAt =
  (program: Program, layout: Layout | undefined): OptionsAt =>
  (path) => {
    const sites =
      layout === undefined
        ? initialSitesAt(program.graph, path)
        : (sitesAt(layout, path) ?? []);
    return sites.length === 0 ? undefined : program.options(sites);
  };
/** Publish a local reading of the root. */
export const publishRoot = (
  program: Program,
  layout: Layout | undefined,
  local: Raw,
): Raw =>
  local === undefined
    ? undefined
    : projectOutput(optionsAt(program, layout), [], local);
/** Choose the next layout from one reading, published under the present layout. */
export const resolveLayout = (
  program: Program,
  layout: Layout | undefined,
  local: Raw,
): Layout | undefined =>
  expandLayout(
    program.graph,
    local,
    publishRoot(program, layout, local),
    program.fuel,
  );

/** Read the whole form locally: typed fields, then the extras of their parents. */
export function viewRoot(
  program: Program,
  layout: Layout,
  extras: Extras,
  root: Raw,
): Raw {
  const compose = (path: Address, value: Raw): Raw =>
    isLive(layout, path)
      ? readBranch(ruleAt(program, layout, path), value, (step, item) =>
          compose([...path, step], item),
        )
      : undefined;
  return attachExtras(liveNames(layout), extras, [], compose([], root));
}

/** The live declarations at a path, or below the last live field its unconditional ones. */
const sourcesAt = (
  program: Program,
  layout: Layout,
  path: Address,
): readonly Site[] =>
  sitesAt(layout, path) ??
  (path.length === 0
    ? []
    : fixedTargetsOf(
        program.graph,
        sourcesAt(program, layout, path.slice(0, -1)),
        path[path.length - 1]!,
      ));
/** Names that belong to fields even while a guard hides them. */
export function reservedNames(program: Program, layout: Layout): Names {
  const live = liveNames(layout);
  const sourcesOf = (path: Address) => sourcesAt(program, layout, path);
  const keys = (path: Address) => [
    ...new Set([
      ...live.keys(path),
      ...namesOf(program.graph, sourcesOf(path)),
    ]),
  ];
  return {
    keys,
    has: (path, step) =>
      live.has(path, step) ||
      (typeof step === 'string'
        ? keys(path).includes(step)
        : targetsOf(program.graph, sourcesOf(path), step).length > 0),
  };
}

/** What the rules of one state observe. */
export interface Reading {
  readonly local: Raw;
  readonly published: Raw;
  /** Published value of a live field that has a local reading. */
  readonly observe: ReadPublic;
  readonly formulaAt: (path: Address) => string | undefined;
  readonly handlerAt: (path: Address) => string | undefined;
  readonly derived: Observations;
  readonly injected: Observations;
}
/** Read a state once for every rule. */
export function readState(program: Program, state: State): Reading {
  const { layout } = state;
  const local = viewRoot(program, layout, state.extras, state.root);
  const published = publishRoot(program, layout, local);
  const observe = (path: Address) =>
    isLive(layout, path) && readAt(local, path) !== undefined
      ? readAt(published, path)
      : undefined;
  const formulaAt = (path: Address) =>
    pickLast(sitesAt(layout, path), ({ pointer }) =>
      program.declaration(pointer).formula ? pointer : undefined,
    );
  const handlerAt = (path: Address) =>
    pickLast(sitesAt(layout, path), ({ pointer }) =>
      program.declaration(pointer).handler ? pointer : undefined,
    );
  const derived = new Map<string, Observation>();
  const injected = new Map<string, Observation>();
  for (const [key, { path }] of layout) {
    const formula = formulaAt(path);
    if (formula !== undefined)
      derived.set(key, {
        pointer: formula,
        values:
          program.declaration(formula).formula!(path).sources.map(observe),
      });
    const handler = handlerAt(path);
    if (handler !== undefined)
      injected.set(key, { pointer: handler, values: [observe(path)] });
  }
  return { local, published, observe, formulaAt, handlerAt, derived, injected };
}

/** Compare a rule's identity and the values it read. */
const isSameObservation = (
  left: Observation | undefined,
  right: Observation | undefined,
): boolean =>
  left === right ||
  (left !== undefined &&
    right !== undefined &&
    left.pointer === right.pointer &&
    isSameValue(left.values, right.values));

/** The writes one wave requests, all from its starting reading. */
export interface Requests {
  readonly derived: readonly Change[];
  readonly injected: readonly Change[];
}
/** Run every rule whose observation changed. */
export function requestWrites(
  program: Program,
  state: State,
  reading: Reading,
): Requests {
  const derived: Change[] = [];
  for (const [key, { path }] of state.layout) {
    const current = reading.derived.get(key);
    const last = state.derived.get(key);
    if (current === undefined || isSameObservation(last, current)) continue;
    if (last === undefined && readAt(reading.local, path) !== undefined)
      continue;
    const formula = program.declaration(current.pointer).formula!(path);
    const value = formula.evaluate(current.values);
    if (value !== undefined) derived.push({ path, value });
  }
  const injected: Change[] = [];
  let root = derived.reduce<Raw>(
    (current, { path, value }) => writeAt(current, path, value),
    state.root,
  );
  for (const source of orderSources(state.layout, reading)) {
    const key = keyOf(source);
    const current = reading.injected.get(key);
    if (
      current === undefined ||
      isSameObservation(state.injected.get(key), current)
    )
      continue;
    const handler = program.declaration(current.pointer).handler!(source);
    for (const { names, value } of handler(current.values[0], reading)) {
      const path = bindNames(program, state.layout, root, names);
      if (path === undefined) continue;
      injected.push({ path, value });
      root = writeAt(root, path, value);
    }
  }
  return { derived, injected };
}
/** Type a decoded path by the declared containers and by the arrays present when the write is routed. */
function bindNames(
  program: Program,
  layout: Layout,
  root: Raw,
  names: readonly string[],
): Address | undefined {
  let path: Address = [];
  let value = root;
  for (const name of names) {
    const sites = sourcesAt(program, layout, path);
    const allows = (kind: string) =>
      sites.every(({ pointer }) =>
        program.declaration(pointer).allows.has(kind),
      );
    const isIndexed =
      allows('array') && (!allows('object') || Array.isArray(value));
    if (!isIndexed && !allows('object')) return undefined;
    if (isIndexed && String(Number(name)) !== name) return undefined;
    const step = isIndexed ? Number(name) : name;
    path = [...path, step];
    value = readAt(value, [step]);
  }
  return sourcesAt(program, layout, path).length > 0 ? path : undefined;
}
/** Order handlers by the rank of the winner, then by item position. */
function orderSources(layout: Layout, reading: Reading): readonly Address[] {
  const tagged = [...layout.values()].map(({ path, sites }) => {
    const pointer = reading.handlerAt(path);
    const winner = [...sites]
      .reverse()
      .find((site) => site.pointer === pointer);
    const indices = path.filter((step) => typeof step === 'number');
    return { path, rank: winner?.rank ?? [], indices };
  });
  return tagged
    .sort(
      (left, right) =>
        compareLists(left.rank, right.rank) ||
        compareLists(left.indices, right.indices),
    )
    .map(({ path }) => path);
}

/** The protected positions of one field, relative to it. */
const maskOf =
  (state: Pick<State, 'held' | 'interior'>, key: string): Mask =>
  (path) =>
    path.length === 0 ? state.held.has(key) : state.interior(key, path);
/** Tell whether some held ancestor protects a position. */
const isHeldAbove = (
  state: Pick<State, 'held' | 'interior'>,
  path: Address,
): boolean =>
  path.some((_, index) => {
    const owner = keyOf(path.slice(0, index));
    return state.held.has(owner) && state.interior(owner, path.slice(index));
  });

/** Keep the data of held fields over the proposal. */
function combineClaims(state: State, proposal: Raw): Raw {
  const claims = [...state.layout].map(([key, { path }]) => {
    const isClaimed =
      state.held.has(key) && readAt(state.root, path) !== undefined;
    const mark = maskOf(state, key);
    const enclosed: Mask = (target) =>
      target.length <= path.length
        ? target.every((step, index) => step === path[index]) &&
          (target.length < path.length || mark([]))
        : path.every((step, index) => step === target[index]) &&
          mark(target.slice(path.length));
    const claim = isClaimed ? mix(enclosed, state.root, undefined) : undefined;
    return { path, claim };
  });
  const joined = claims.reduceRight<Raw>(
    (rest, { claim }) => fill(claim, rest),
    undefined,
  );
  const isLocked: Mask = (target) =>
    claims.some(
      ({ path, claim }) =>
        path.length <= target.length && supportOf(claim)(target),
    );
  return fill(adaptClaim(isLocked, joined, proposal), proposal);
}
/** Keep the extras that a held ancestor shows over the incoming ones. */
function protectExtras(
  state: Pick<State, 'held' | 'interior' | 'extras'>,
  tree: Raw,
  incoming: Extras,
): Extras {
  return remember({
    keys: (path) =>
      isObject(readAt(tree, path))
        ? fieldsOf(
            mix(
              (rest) =>
                rest.length === 0 || isHeldAbove(state, [...path, ...rest]),
              state.extras.keys(path),
              incoming.keys(path),
            ),
          )
        : NO_FIELDS,
    slot: (path, index) =>
      index < positionsOf(readAt(tree, path)).length
        ? mix(
            (rest) => isHeldAbove(state, [...path, index, ...rest]),
            state.extras.slot(path, index),
            incoming.slot(path, index),
          )
        : undefined,
  });
}

/** Keep every private value under a name that neither layout shows. */
function restoreFrozen(
  before: Names,
  after: Names,
  path: Address,
  old: Raw,
  next: Raw,
): Raw {
  const child = (step: string | number, item: Raw) =>
    restoreFrozen(
      before,
      after,
      [...path, step],
      typeof step === 'number'
        ? positionsOf(old)[step]
        : readKey(fieldsOf(old), step),
      item,
    );
  if (isObject(next)) {
    const names = [...before.keys(path), ...after.keys(path)];
    return overlay(
      fieldsOf(old),
      names.map((name) => [name, child(name, readKey(next, name))]),
    );
  }
  if (!Array.isArray(next)) return next;
  return next.map((item: Raw, index) =>
    before.has(path, index) || after.has(path, index)
      ? child(index, item)
      : positionsOf(old)[index],
  );
}

/** Protect what a held field shows after an input. */
export function captureInterior(
  view: Raw,
  held: ReadonlySet<string>,
): Interior {
  return (key, path) =>
    held.has(key) &&
    readAt(view, [...(JSON.parse(key) as Address), ...path]) !== undefined;
}

/** Install the writes of one wave, then choose the next layout and fill what enters. */
export function advanceState(
  program: Program,
  state: State,
  reading: Reading,
  requests: Requests,
): State | undefined {
  const { layout, root } = state;
  const writes = [...requests.derived, ...requests.injected];
  const reserved = reservedNames(program, layout);
  const parts = writes.reduce<Parts>(
    (current, write) => putChange(reserved, current, write),
    { root, extras: state.extras },
  );
  const tree = combineClaims(state, parts.root);
  const extras =
    writes.length === 0
      ? state.extras
      : protectExtras(state, tree, parts.extras);

  const next = resolveLayout(
    program,
    layout,
    viewRoot(program, layout, extras, tree),
  );
  if (next === undefined) return undefined;

  const grants = new Map<string, Change>();
  for (const [key, { path }] of next) {
    if (layout.has(key)) continue;
    const rule = ruleAt(program, next, path);
    const value = startField(
      rule,
      effectiveDefault(program, next, path),
      readAt(root, path),
    );
    if (readField(rule, value) !== undefined) grants.set(key, { path, value });
  }
  const held = new Set(
    [...next.keys()].filter((key) =>
      layout.has(key) ? state.held.has(key) : grants.has(key),
    ),
  );
  const granted = [...grants.values()].reduce<Raw>(
    (current, { path, value }) => writeAt(current, path, value),
    tree,
  );
  const view = viewRoot(program, next, extras, granted);
  const supplied = [...grants.values()].reduce<Raw>(
    (current, { path, value }) => {
      const admitted = mix(supportOf(readAt(view, path)), value, undefined);
      return modify(current, path, (proposal) => fill(admitted, proposal));
    },
    tree,
  );
  const interior: Interior = (key, path) => {
    if (layout.has(key) === next.has(key)) return state.interior(key, path);
    const grant = grants.get(key);
    return (
      grant !== undefined &&
      supportOf(grant.value)(path) &&
      supportOf(readAt(view, grant.path))(path)
    );
  };

  let nextInterior = interior;
  let entered = extras;
  if (grants.size > 0) {
    const fresh = new Set([...held].filter((key) => !layout.has(key)));
    const preview = viewRoot(program, next, state.extras, granted);
    const incoming = captureInterior(preview, fresh);
    nextInterior = (key, path) =>
      fresh.has(key) ? incoming(key, path) : interior(key, path);
    entered = protectExtras(
      { held: fresh, interior: incoming, extras: state.extras },
      supplied,
      extras,
    );
  }
  const stored = restoreFrozen(
    liveNames(layout),
    liveNames(next),
    [],
    root,
    supplied,
  );
  const ownerExtras = (path: Address) =>
    isLive(layout, path) ||
    isLive(next, path) ||
    (readAt(root, path) !== undefined && readAt(stored, path) === undefined)
      ? entered
      : state.extras;
  return {
    root: stored,
    layout: next,
    held,
    interior: nextInterior,
    derived: reading.derived,
    injected: reading.injected,
    extras: prune(liveNames(next), {
      keys: (path) => ownerExtras(path).keys(path),
      slot: (path, index) => ownerExtras(path).slot(path, index),
    }),
  };
}

/** Tell whether every rule saw its present observation and the layout reproduces itself. */
export function isSettled(
  program: Program,
  state: State,
  reading: Reading,
): boolean {
  const isCurrent = (last: Observations, current: Observations) =>
    [...new Set([...last.keys(), ...current.keys()])].every((key) =>
      isSameObservation(last.get(key), current.get(key)),
    );
  if (
    !isCurrent(state.derived, reading.derived) ||
    !isCurrent(state.injected, reading.injected)
  )
    return false;
  const next = resolveLayout(program, state.layout, reading.local);
  return next !== undefined && isSameLayout(next, state.layout);
}
