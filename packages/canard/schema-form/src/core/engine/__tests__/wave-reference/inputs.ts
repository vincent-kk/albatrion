/** Transcribes `Form/Input` and `Contract/Commands.lean`, `Contract/ArrayInput.lean`: wave 0 of every input. */
import {
  type Address,
  type Fields,
  NO_FIELDS,
  type Raw,
  fieldsOf,
  isArray,
  isObject,
  keyOf,
  mergeInput,
  modify,
  overlay,
  positionsOf,
  readAt,
  readKey,
  startsWith,
  writeAt,
} from './algebra';
import { effectiveDefault, enterFields } from './defaults';
import {
  type Extras,
  type Names,
  type Parts,
  attachExtras,
  extrasOf,
  isInsideNames,
  liveNames,
  prune,
  remember,
  stripExtras,
  without,
} from './extras';
import { type Layout, isLive } from './graph';
import {
  type Interpretation,
  readBranch,
  readField,
  readInserted,
  updateField,
} from './interpretation';
import {
  type Observations,
  type Program,
  type State,
  captureInterior,
  reservedNames,
  resolveLayout,
  ruleAt,
  viewRoot,
} from './program';

/** Follow fields across an input. A field that starts over, or disappears, has no counterpart. */
interface Origin {
  readonly sourceOf: (target: Address) => Address | undefined;
  readonly targetOf: (source: Address) => Address | undefined;
}
/** Every field stays at its address. */
const IN_PLACE: Origin = {
  sourceOf: (target) => target,
  targetOf: (source) => source,
};
/** No field existed before a load. */
const FROM_NOTHING: Origin = {
  sourceOf: () => undefined,
  targetOf: () => undefined,
};

/** Build the state of an input from its installed values. */
function enterState(
  program: Program,
  layout: Layout,
  parts: Parts,
  previous: State | undefined,
  origin: Origin,
): State {
  const extras = prune(liveNames(layout), parts.extras);
  const held = new Set<string>();
  const derived: [string, NonNullable<ReturnType<Observations['get']>>][] = [];
  const injected: typeof derived = [];
  const carry = (path: Address): boolean => {
    const from = origin.sourceOf(path);
    if (previous === undefined || from === undefined) return false;
    const key = keyOf(path);
    const formula = previous.derived.get(keyOf(from));
    const handler = previous.injected.get(keyOf(from));
    if (formula !== undefined) derived.push([key, formula]);
    if (handler !== undefined) injected.push([key, handler]);
    return isLive(previous.layout, from);
  };
  for (const [key, { path }] of layout) {
    const wasLive = carry(path);
    const value = readField(
      ruleAt(program, layout, path),
      readAt(parts.root, path),
    );
    if (!wasLive && value !== undefined) held.add(key);
  }
  for (const { path } of previous?.layout.values() ?? []) {
    const target = origin.targetOf(path);
    if (target !== undefined && !isLive(layout, target)) carry(target);
  }
  return {
    root: parts.root,
    extras,
    layout,
    held,
    interior: captureInterior(
      viewRoot(program, layout, extras, parts.root),
      held,
    ),
    derived: new Map(derived),
    injected: new Map(injected),
  };
}

/** Load a form. The first guards read the supplied data before any default. */
export function loadState(program: Program, input: Raw): State | undefined {
  const compose = (path: Address, value: Raw): Raw =>
    readBranch(ruleAt(program, undefined, path), value, (step, item) =>
      compose([...path, step], item),
    );
  const layout = resolveLayout(program, undefined, compose([], input));
  if (layout === undefined) return undefined;
  const raw = enterFields(program, layout, [], undefined, input);
  const names = reservedNames(program, layout);
  const parts = {
    root: stripExtras(names, [], raw),
    extras: extrasOf(names, raw),
  };
  return enterState(program, layout, parts, undefined, FROM_NOTHING);
}

/** The reading rules and defaults by address. */
interface FieldRules {
  readonly rule: (path: Address) => Interpretation;
  readonly fallback: (path: Address) => Raw;
}
/** Carry the originals of surviving fields through an edit, deciding each field by its activity. */
function assembleOriginals(
  before: Names,
  now: Names,
  rules: FieldRules,
  path: Address,
  old: Raw,
  proposed: Raw,
): Raw {
  const decide = (step: string | number, stored: Raw, value: Raw): Raw => {
    const childPath = [...path, step];
    const next = updateField(
      rules.rule(childPath),
      before.has(path, step),
      now.has(path, step),
      rules.fallback(childPath),
      stored,
      value,
    );
    return assembleOriginals(before, now, rules, childPath, stored, next);
  };
  if (isObject(proposed)) {
    const raw = fieldsOf(old);
    const names = [...before.keys(path), ...now.keys(path)];
    return overlay(
      raw,
      names.map((name) => [
        name,
        decide(name, readKey(raw, name), readKey(proposed, name)),
      ]),
    );
  }
  if (!isArray(proposed)) return proposed;
  return proposed.map((item, index) =>
    before.has(path, index) || now.has(path, index)
      ? decide(index, positionsOf(old)[index], item)
      : item,
  );
}

/** Install one atomic edit: read the whole proposal once, then supply the originals of the chosen layout. */
function changeState(
  program: Program,
  state: State,
  preview: Extras,
  proposed: Raw,
  supply: (layout: Layout) => Parts,
  origin: Origin,
): State | undefined {
  const layout = resolveLayout(
    program,
    state.layout,
    viewRoot(program, state.layout, preview, proposed),
  );
  return layout === undefined
    ? undefined
    : enterState(program, layout, supply(layout), state, origin);
}

/** An object command: whether omitted keys keep their value, and the named keys. */
interface ObjectCommand {
  readonly isMerge: boolean;
  readonly input: Fields;
}
/** Restrict a command to one object below the root. */
const commandAt = (command: ObjectCommand, path: Address): ObjectCommand =>
  path.reduce<ObjectCommand>((current, step) => {
    const isNamed = Object.prototype.hasOwnProperty.call(current.input, step);
    const input = current.input[step];
    if (isNamed && !isObject(input))
      return { isMerge: false, input: NO_FIELDS };
    return { ...current, input: isNamed ? fieldsOf(input) : NO_FIELDS };
  }, command);

/** Overwrite or merge an object at the root. */
export function editObject(
  program: Program,
  state: State,
  command: ObjectCommand,
): State | undefined {
  const before = liveNames(state.layout);
  const preview = remember({
    keys: (path) => {
      const old = state.extras.keys(path);
      if (path.some((step) => typeof step === 'number')) return old;
      const { isMerge, input } = commandAt(command, path);
      const proposal = mergeInput(input, isMerge ? old : undefined);
      return without(fieldsOf(proposal), before.keys(path));
    },
    slot: state.extras.slot,
  });
  const proposed = mergeInput(
    command.input,
    command.isMerge ? state.root : undefined,
  );
  const supply = (layout: Layout): Parts => {
    const now = liveNames(layout);
    const root = assembleOriginals(
      before,
      now,
      rulesOf(program, layout),
      [],
      state.root,
      proposed,
    );
    const isOwned = (path: Address) =>
      isInsideNames(before, path) || isInsideNames(now, path);
    return {
      root,
      extras: {
        keys: (path) => {
          if (!isObject(readAt(root, path))) return NO_FIELDS;
          return (isOwned(path) ? preview : state.extras).keys(path);
        },
        slot: (path, index) =>
          index < positionsOf(readAt(root, path)).length
            ? state.extras.slot(path, index)
            : undefined,
      },
    };
  };
  return changeState(program, state, preview, proposed, supply, IN_PLACE);
}
/** The rules of one layout by address. */
const rulesOf = (program: Program, layout: Layout): FieldRules => ({
  rule: (path) => ruleAt(program, layout, path),
  fallback: (path) => effectiveDefault(program, layout, path),
});

/** Write a scalar, or clear, below an array item. The model covers it only while the layout stays. */
export function editIndexed(
  program: Program,
  state: State,
  path: Address,
  value: Raw,
): State | undefined {
  const root = writeAt(state.root, path, value);
  const next = changeState(
    program,
    state,
    state.extras,
    root,
    () => ({ root, extras: state.extras }),
    IN_PLACE,
  );
  if (
    next !== undefined &&
    [...next.layout.keys()].join() !== [...state.layout.keys()].join()
  )
    throw new Error(
      'indexed value changed the layout outside the leaf contract',
    );
  return next;
}

/** One array method, or a whole-array replacement. */
export type ArrayEdit =
  | { readonly type: 'insert'; readonly index: number; readonly value: Raw }
  | { readonly type: 'remove'; readonly index: number }
  | { readonly type: 'push'; readonly value: Raw }
  | { readonly type: 'pop' }
  | { readonly type: 'clear' }
  | { readonly type: 'replace'; readonly items: readonly Raw[] };
/** The new positions with the old index each one came from. */
interface Movement {
  readonly items: readonly Raw[];
  readonly from: readonly (number | undefined)[];
}
/** Run a method on values and on their old indices alike. */
function moveItems(items: readonly Raw[], edit: ArrayEdit): Movement {
  if (edit.type === 'replace')
    return { items: edit.items, from: edit.items.map(() => undefined) };
  const move = <Item>(list: readonly Item[], fresh: Item): Item[] => {
    const last = list.length - 1;
    switch (edit.type) {
      case 'insert':
        return edit.index > list.length
          ? [...list]
          : [...list.slice(0, edit.index), fresh, ...list.slice(edit.index)];
      case 'push':
        return [...list, fresh];
      case 'remove':
        return list.filter((_, index) => index !== edit.index);
      case 'pop':
        return list.filter((_, index) => index !== last);
      case 'clear':
        return [];
    }
  };
  const value = 'value' in edit ? edit.value : undefined;
  return {
    items: move(items, value),
    from: move<number | undefined>(
      items.map((_, index) => index),
      undefined,
    ),
  };
}

/** Edit the array at a live field. */
export function editArray(
  program: Program,
  state: State,
  path: Address,
  edit: ArrayEdit,
): State | undefined {
  const { items, from } = moveItems(
    positionsOf(readAt(state.root, path)),
    edit,
  );
  const proposed = writeAt(state.root, path, items);
  const isArrayPath = (target: Address) => keyOf(target) === keyOf(path);
  const follow =
    (indexOf: (index: number) => number | undefined) =>
    (target: Address): Address | undefined => {
      const index = target[path.length];
      if (!startsWith(target, path) || typeof index !== 'number') return target;
      const other = indexOf(index);
      return other === undefined
        ? undefined
        : [...path, other, ...target.slice(path.length + 1)];
    };
  const originOf = follow((index) => from[index]);
  const targetOf = follow((source) => {
    const index = from.indexOf(source);
    return index < 0 ? undefined : index;
  });
  const oldNames = liveNames(state.layout);
  const before = reservedNames(program, state.layout);
  const incoming = extrasOf(before, proposed);
  const preview = remember({
    keys: (target) => {
      const source = originOf(target);
      return source ? state.extras.keys(source) : incoming.keys(target);
    },
    slot: (target, index) => {
      if (isArrayPath(target)) {
        const source = from[index];
        return source === undefined || oldNames.has(path, source)
          ? incoming.slot(target, index)
          : state.extras.slot(path, source);
      }
      const source = originOf(target);
      return source
        ? state.extras.slot(source, index)
        : incoming.slot(target, index);
    },
  });
  const supply = (layout: Layout): Parts => {
    const after = reservedNames(program, layout);
    const isFrozen = (index: number) =>
      !before.has(path, index) &&
      readAt(state.root, [...path, index]) !== undefined;
    const isField = (index: number) => {
      const source = from[index];
      return (
        after.has(path, index) ||
        (source !== undefined && (before.has(path, index) || isFrozen(source)))
      );
    };
    const isRestarted = (index: number) => {
      const source = from[index];
      return (
        source === undefined ||
        !isField(index) ||
        (!before.has(path, source) && !isFrozen(source))
      );
    };
    const assembled = items.map((raw, index) => {
      const target = [...path, index];
      const source = from[index];
      let value = raw;
      if (source !== undefined) {
        const wasField = before.has(path, source);
        const isOldField = before.has(path, index);
        if (wasField && !isOldField)
          value = attachExtras(oldNames, state.extras, [...path, source], raw);
        else if (isOldField || !after.has(path, index))
          value = raw === undefined ? state.extras.slot(path, source) : raw;
      }
      if (isRestarted(index)) {
        if (!isLive(layout, target)) return value;
        const entered = enterFields(program, layout, target, undefined, value);
        return edit.type !== 'replace' && source === undefined
          ? readInserted(ruleAt(program, layout, target), value, entered)
          : entered;
      }
      const rules = rulesOf(program, layout);
      return assembleOriginals(
        rebaseNames(oldNames, [...path, source!]),
        rebaseNames(liveNames(layout), target),
        {
          rule: (rest) => rules.rule([...target, ...rest]),
          fallback: (rest) => rules.fallback([...target, ...rest]),
        },
        [],
        value,
        value,
      );
    });
    const entering = extrasOf(after, writeAt(proposed, path, assembled));
    const root = modify(proposed, path, () =>
      assembled.map((raw, index) => {
        if (!isField(index)) return undefined;
        return isRestarted(index)
          ? stripExtras(after, [...path, index], raw)
          : raw;
      }),
    );
    const survivorOf = (target: Address) => {
      const index = target[path.length];
      const isRow = startsWith(target, path) && typeof index === 'number';
      return isRow && isRestarted(index) ? undefined : originOf(target);
    };
    return {
      root,
      extras: {
        keys: (target) => {
          const source = survivorOf(target);
          return source ? state.extras.keys(source) : entering.keys(target);
        },
        slot: (target, index) => {
          if (isArrayPath(target))
            return isField(index) ? undefined : entering.slot(target, index);
          const source = survivorOf(target);
          return source
            ? state.extras.slot(source, index)
            : entering.slot(target, index);
        },
      },
    };
  };
  return changeState(program, state, preview, proposed, supply, {
    sourceOf: originOf,
    targetOf,
  });
}
/** Read names relative to a base address. */
const rebaseNames = (names: Names, base: Address): Names => ({
  keys: (path) => names.keys([...base, ...path]),
  has: (path, step) => names.has([...base, ...path], step),
});
