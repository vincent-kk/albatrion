import type { BlueprintSchema } from '../../../blueprint';

/** Shape a generated form is built around; every seed draws one. */
export type OrderedGateClass = 'sibling' | 'twoLevels' | 'gatedChild';

/** Every class the generator draws, in seed order. */
export const ORDERED_GATE_CLASSES: readonly OrderedGateClass[] = [
  'sibling',
  'twoLevels',
  'gatedChild',
];

/** A seeded acyclic gate form with its load. */
export interface OrderedGateForm {
  /** Shape the seed is built around. */
  shape: OrderedGateClass;
  /** Authored schema in its generated declaration order. */
  schema: BlueprintSchema;
  /** First-load snapshot. */
  load: Record<string, unknown>;
  /** Whether every condition reads through a call or a dynamic access, so no decision keeps remembered input values. */
  isOpaque: boolean;
  /**
   * Whether a condition reads a gated field whose default fills it in the same load, because the
   * load does not supply its value; such a form may read differently from a fresh load of its own
   * settled value, which supplies that value (the fill class, outside the redecide piece).
   */
  readsFilledDefault: boolean;
}

/** Share of seeds whose load supplies the values of the gated fields with defaults. */
export const SUPPLIED_DEFAULTS_SHARE = 0.3;

/** Share of seeds whose conditions read through a call or a dynamic access. */
export const OPAQUE_READER_SHARE = 0.4;

/** A gated place: the path it guards and the path whose gate must be decided before it reads. */
interface Slot {
  /** Absolute path of the gated field, or of the field whose default or type a root gate selects. */
  path: string;
  /** Pointer prefix that reaches the root from the gate's evaluation point. */
  toRoot: string;
  /** Gated fields its own existence depends on (its own and its ancestors'). */
  requires: readonly string[];
}

/** Ungated paths every gate may read. */
const SOURCES = ['/a', '/n', '/o/y', '/arr/0/m'];

/** Gated places in a fixed naming; the generator draws their decision order. */
const SLOTS: readonly Slot[] = [
  { path: '/o/x', toRoot: '../..', requires: ['/o/x'] },
  { path: '/p/q/z', toRoot: '../../..', requires: ['/p/q/z'] },
  { path: '/r', toRoot: '..', requires: ['/r'] },
  { path: '/r/w', toRoot: '../..', requires: ['/r', '/r/w'] },
  { path: '/f', toRoot: '.', requires: [] },
  { path: '/u', toRoot: '.', requires: [] },
];

/** Value a created path holds, so a value condition can name it. */
const CREATED: Record<string, string> = {
  '/o/x': 'd',
  '/p/q/z': 'd',
  '/r/w': 'd',
};

/**
 * Deterministic generator of 32-bit draws (mulberry32).
 * @param seed - Positive integer seed
 * @returns A function returning the next draw in [0, 1)
 */
export const createRandom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * Build one acyclic form whose gates read sibling and descendant paths.
 * A gate reads only sources and places decided before it, so no gate reads what it decides.
 * @param seed - Seed of the form
 * @returns The shape, the schema and a load drawing sources at random
 */
export const createOrderedGateForm = (seed: number): OrderedGateForm => {
  const random = createRandom(seed);
  const style = createRandom(seed * 104729);
  const isOpaque = style() < OPAQUE_READER_SHARE;
  const isSupplied = createRandom(seed * 15485863)() < SUPPLIED_DEFAULTS_SHARE;
  let readsFilledDefault = false;
  const shape = ORDERED_GATE_CLASSES[seed % ORDERED_GATE_CLASSES.length];
  const forced: Record<string, string> =
    shape === 'sibling'
      ? { '/o/x': '/p/q/z' }
      : shape === 'twoLevels'
        ? { '/f': '/p/q/z' }
        : { '/r/w': '/o/x' };
  const order = [...SLOTS]
    .map((slot) => ({ slot, rank: random() }))
    .sort((left, right) => left.rank - right.rank)
    .map(({ slot }) => slot);
  const target = Object.values(forced)[0];
  const reader = Object.keys(forced)[0];
  const ranked = order.filter(
    (slot) => slot.path !== target && slot.path !== reader,
  );
  const targetSlot = SLOTS.find((slot) => slot.path === target)!;
  const readerSlot = SLOTS.find((slot) => slot.path === reader)!;
  const position = Math.floor(random() * (ranked.length + 1));
  ranked.splice(position, 0, targetSlot, readerSlot);
  if (reader === '/r/w') {
    const parent = ranked.findIndex((slot) => slot.path === '/r');
    const child = ranked.findIndex((slot) => slot.path === '/r/w');
    if (parent > child) ranked.splice(child, 0, ranked.splice(parent, 1)[0]);
  }
  const decided = new Set<string>();
  const conditions: Record<string, string> = {};
  for (const slot of ranked) {
    const readable = [
      ...SOURCES,
      ...Object.keys(CREATED).filter((path) =>
        SLOTS.find((candidate) => candidate.path === path)!.requires.every(
          (required) => decided.has(required),
        ),
      ),
    ];
    const read =
      forced[slot.path] ?? readable[Math.floor(random() * readable.length)];
    const isPresence = random() < 0.5;
    if (CREATED[read] !== undefined && !isSupplied) readsFilledDefault = true;
    const expected =
      CREATED[read] !== undefined
        ? `"${CREATED[read]}"`
        : read === '/n'
          ? '1'
          : '"y"';
    const pointer = slot.toRoot + read;
    conditions[slot.path] = !isOpaque
      ? pointer + (isPresence ? ' !== undefined' : ' === ' + expected)
      : style() < 0.5
        ? `String(${pointer})` +
          (isPresence
            ? ' !== "undefined"'
            : ` === "${expected.replace(/"/g, '')}"`)
        : `[${pointer}][0]` +
          (isPresence ? ' !== undefined' : ' === ' + expected);
    decided.add(slot.path);
  }
  const gated = (schema: Record<string, unknown>, path: string) => ({
    ...schema,
    controls: { active: conditions[path] },
  });
  const schema: BlueprintSchema = {
    type: 'object',
    properties: {
      a: { type: 'string' },
      n: { type: 'number' },
      f: { type: 'string' },
      u: { type: ['string', 'number'] },
      o: {
        type: 'object',
        properties: {
          x: gated({ type: 'string', default: 'd' }, '/o/x'),
          y: { type: 'string' },
        },
      },
      p: {
        type: 'object',
        properties: {
          q: {
            type: 'object',
            properties: { z: gated({ type: 'string', default: 'd' }, '/p/q/z') },
          },
        },
      },
      r: gated(
        {
          type: 'object',
          properties: { w: gated({ type: 'string', default: 'd' }, '/r/w') },
        },
        '/r',
      ),
      arr: {
        type: 'array',
        items: { type: 'object', properties: { m: { type: 'string' } } },
      },
    },
    allOf: [
      {
        controls: { active: conditions['/f'] },
        properties: { f: { default: 'F' } },
      },
      {
        controls: { active: conditions['/u'] },
        properties: { u: { type: 'number' } },
      },
    ],
  };
  const load: Record<string, unknown> = {};
  if (random() < 0.7) load.a = 'y';
  if (random() < 0.7) load.n = 1;
  if (random() < 0.7) load.o = { y: 'y' };
  if (random() < 0.7) load.arr = [{ m: 'y' }];
  if (random() < 0.7) load.u = 3;
  if (isSupplied) {
    load.o = { ...Object(load.o), x: CREATED['/o/x'] };
    load.p = { q: { z: CREATED['/p/q/z'] } };
    load.r = { w: CREATED['/r/w'] };
  }
  return { shape, schema, load, isOpaque, readsFilledDefault };
};
