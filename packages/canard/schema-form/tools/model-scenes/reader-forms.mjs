import { createDice } from './dice.mjs';

/**
 * Shared parts of the generators whose handlers and formulas read whole values (`boundary-generators/*-handlers.mjs`). Such a
 * generator prints its small complete shapes without an argument, and random forms with `random <first seed> <count>`.
 */
export const NUMBER = { type: 'number' };
export const TEXT = { type: 'string' };
export const object = (properties, more) => ({
  type: 'object',
  properties,
  ...more,
});
export const list = (items, more) => ({ type: 'array', items, ...more });
export const nullable = ({ type, ...rest }) => ({
  type: [type, 'null'],
  ...rest,
});
/** State a condition beside what a declaration has. */
export const when = (active, schema) => ({
  ...schema,
  controls: { ...schema.controls, active },
});
/** A handler that writes `mark` to `/out` and what it sees to `/see`, so a run shows as well as its value. */
export const marks = (mark = 1, see = '/see') => [
  { write: { '/out': mark, [see]: { seen: 1 } } },
];
/** Put another value at `/out`, so that a handler that runs again shows even if it writes the same. */
export const FIRE = { set: ['out', 50] };
/** Let `/out` be set before every input. */
export const fired = (steps) => steps.flatMap((step) => [FIRE, step]);

/** Look up a declaration by its pointer. */
export const lookUp = (schema, pointer) =>
  pointer
    .replace(/^#\/?/, '')
    .split('/')
    .filter(Boolean)
    .reduce((value, name) => value?.[name], schema);

/** Leave `additionalProperties` out of a schema. */
const leaveOpen = (value) => {
  if (Array.isArray(value)) return value.map(leaveOpen);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, part]) =>
      key === 'additionalProperties' ? [] : [[key, leaveOpen(part)]],
    ),
  );
};

/**
 * Print one form. The model has no `additionalProperties`, and the engine keeps every value under one (`compile/DETAIL.md`), so
 * the model is asked without it and the engine gets it as `engineSchema`.
 * @throws Error when a handler's pointer leads nowhere, because the model would then read a form without that handler.
 */
export function print(name, { schema, ...form }) {
  for (const pointer of Object.keys(form.inject ?? {}))
    if (lookUp(schema, pointer) === undefined)
      throw new Error(`${name}: no declaration at ${pointer}`);
  const isClosed = JSON.stringify(schema).includes('"additionalProperties"');
  console.log(
    JSON.stringify({
      name,
      schema: leaveOpen(schema),
      ...(isClosed && { engineSchema: schema }),
      ...form,
    }),
  );
}

/**
 * Print what a generator was asked for: its small shapes, or random forms of its schemas.
 * @param {string} origin The origin of the boundary table.
 * @param {() => void} printShapes Prints the small complete shapes.
 * @param {(dice: ReturnType<typeof createDice>) => { schema: object, context?: () => object }} drawSchema Draws one schema.
 * @param {string} [prefix] What stands before the seed in the name of a random form.
 */
export function run(origin, printShapes, drawSchema, prefix = 'random') {
  const [mode, first, count] = process.argv.slice(2);
  if (mode !== 'random') return printShapes();
  for (let seed = Number(first); seed < Number(first) + Number(count); seed++)
    print(`${origin}/${prefix}/${seed}`, createReaderForm(seed, drawSchema));
}

const COMBINERS = ['allOf', 'oneOf', 'anyOf'];
const SCALARS = {
  number: [0, 1, 2, 5],
  string: ['', 'a', 'b', '7'],
  boolean: [true, false],
  null: [null],
};

/**
 * Add random handlers, values and inputs to a schema of a family. Values follow every declaration of a place, whether its
 * condition holds or not, so they also hold what no declaration in effect names.
 * @param {number} seed
 * @param {Parameters<typeof run>[2]} drawSchema
 */
export function createReaderForm(seed, drawSchema) {
  const dice = createDice(seed * 104729 + 97);
  const { chance, pick, count, many } = dice;
  const { schema, context } = drawSchema(dice);

  /** Every declaration that says the same place, its references followed; a recursion ends where it repeats itself. */
  const spread = (declarations, seen = []) =>
    declarations.flatMap((declaration) => {
      if (!declaration || seen.includes(declaration)) return [];
      const known = [...seen, declaration];
      const parts = COMBINERS.flatMap((keyword) => declaration[keyword] ?? []);
      if (declaration.$ref) parts.push(lookUp(schema, declaration.$ref));
      return [declaration, ...spread(parts, known)];
    });
  const shapeOf = (declarations) => {
    const all = spread(declarations);
    const names = [
      ...new Set(all.flatMap(({ properties = {} }) => Object.keys(properties))),
    ];
    const kinds = [...new Set(all.flatMap(({ type = [] }) => type))];
    return {
      kinds,
      literals: all.flatMap((one) =>
        'const' in one ? [one.const] : (one.enum ?? []),
      ),
      names,
      child: (name) =>
        all.map(({ properties }) => properties?.[name]).filter(Boolean),
      row: (index) =>
        all.flatMap(
          ({ prefixItems = [], items }) => prefixItems[index] ?? items ?? [],
        ),
      isList: kinds.includes('array'),
    };
  };
  const scalarOf = ({ kinds, literals }) => {
    if (literals.length && chance(0.85)) return pick(literals);
    const own = kinds.filter((kind) => kind in SCALARS);
    return own.length && chance(0.95)
      ? pick(SCALARS[pick(own)])
      : pick(['zz', 3, null]);
  };
  const valueOf = (declarations, depth = 0) => {
    const shape = shapeOf(declarations);
    const kind = pick(shape.kinds.length ? shape.kinds : ['number']);
    // A recursion ends in empty containers.
    if (depth > 4 && (kind === 'object' || kind === 'array'))
      return kind === 'object' ? {} : [];
    if (kind === 'object') {
      const names = shape.names.filter((name) =>
        shape.child(name).some((one) => 'const' in one || 'enum' in one)
          ? chance(0.85)
          : chance(0.6),
      );
      const value = Object.fromEntries(
        names.map((name) => [name, valueOf(shape.child(name), depth + 1)]),
      );
      if (chance(0.12)) value.extra = count(1, 3);
      return value;
    }
    if (kind === 'array')
      return Array.from({ length: count(0, 3) }, (_, index) =>
        valueOf(shape.row(index), depth + 1),
      );
    return scalarOf(shape);
  };
  /** Walk to a place some declaration names, or stop on the way. */
  const walk = (accepts) => {
    let declarations = [schema];
    const address = [];
    let found;
    for (let depth = 0; depth < 6; depth++) {
      const shape = shapeOf(declarations);
      if (address.length && accepts(shape)) {
        found = { address: [...address], shape, declarations };
        if (chance(0.45)) break;
      }
      const name =
        shape.isList && (!shape.names.length || chance(0.5))
          ? count(0, 1)
          : shape.names.length
            ? pick(shape.names)
            : undefined;
      if (name === undefined || name === 'out') break;
      address.push(name);
      declarations =
        typeof name === 'number' ? shape.row(name) : shape.child(name);
      if (!declarations.length) break;
    }
    return found;
  };
  /** Take the first of several walks that finds such a place; a form can have none. */
  const placeOf = (accepts) => {
    for (let walks = 0; walks < 8; walks++) {
      const found = walk(accepts);
      if (found) return found;
    }
    return undefined;
  };
  const isScalar = ({ kinds }) =>
    kinds.some((kind) => kind in SCALARS && kind !== 'null');

  const hosts = [];
  const visit = (declaration, pointer) => {
    if (!declaration || typeof declaration !== 'object') return;
    const kinds = shapeOf([declaration]).kinds;
    if (pointer !== '#/properties/out' && kinds.length)
      hosts.push({
        pointer,
        kinds,
        isBox: kinds.some((kind) => kind === 'object' || kind === 'array'),
      });
    for (const [name, child] of Object.entries(declaration.properties ?? {}))
      visit(child, `${pointer}/properties/${name}`);
    if (declaration.items) visit(declaration.items, `${pointer}/items`);
    for (const keyword of ['prefixItems', ...COMBINERS])
      (declaration[keyword] ?? []).forEach((child, index) =>
        visit(child, `${pointer}/${keyword}/${index}`),
      );
  };
  visit(schema, '#');
  for (const [name, definition] of Object.entries(schema.$defs ?? {}))
    visit(definition, `#/$defs/${name}`);

  const boxes = hosts.filter(
    ({ isBox, pointer }) => isBox && (pointer !== '#' || chance(0.15)),
  );
  const inject = {};
  for (const { pointer, kinds, isBox } of many(1, 3, () =>
    boxes.length && chance(0.7)
      ? pick(boxes)
      : pick(hosts.filter((host) => host.pointer !== '#')),
  )) {
    if (inject[pointer]) continue;
    const write = () => {
      const entries = [['/out', count(1, 9)]];
      // The value of the form holds `/see`, so a handler of the form that copied it would grow without end.
      if (pointer !== '#' && chance(0.5))
        entries.push([pick(['/see', '/see', '/saw']), { seen: 1 }]);
      if (chance(0.35)) {
        const target = placeOf(isScalar);
        if (target)
          entries.push([
            '/' + target.address.join('/'),
            chance(0.15) ? { clear: 1 } : { give: scalarOf(target.shape) },
          ]);
      }
      if (chance(0.15)) {
        const target = placeOf(
          ({ kinds: own }) => own.includes('object') || own.includes('array'),
        );
        if (target)
          entries.push([
            '/' + target.address.join('/'),
            { give: valueOf(target.declarations, 3) },
          ]);
      }
      return Object.fromEntries(entries);
    };
    const rows = [];
    // An empty text as `when` stands for a value that is no number.
    if (!isBox && chance(0.4))
      rows.push({
        when: pick(SCALARS[pick(kinds.filter((kind) => kind in SCALARS))]),
        write: write(),
      });
    if (isBox && kinds.includes('null') && chance(0.4))
      rows.push({ when: null, write: write() });
    rows.push({ write: write() });
    inject[pointer] = rows;
  }

  const step = () =>
    pick([
      () => {
        const at = placeOf(isScalar);
        return at && { set: [at.address, scalarOf(at.shape)] };
      },
      () => {
        const at = placeOf(isScalar);
        return at && { set: [at.address, scalarOf(at.shape)] };
      },
      () => {
        const name = pick(
          shapeOf([schema]).names.filter(
            (own) =>
              own.length < 3 && isScalar(shapeOf(shapeOf([schema]).child(own))),
          ),
        );
        return (
          name && {
            set: [[name], scalarOf(shapeOf(shapeOf([schema]).child(name)))],
          }
        );
      },
      () => {
        const at = placeOf(() => true);
        return at && { delete: [at.address] };
      },
      () => {
        const at = placeOf(({ isList }) => isList);
        if (!at) return undefined;
        const row = () => valueOf(at.shape.row(1), 2);
        return pick([
          { push: [at.address, row()] },
          { push: [at.address, row()] },
          { insert: [at.address, 0, row()] },
          { remove: [at.address, 0] },
          { remove: [at.address, 1] },
          { pop: [at.address] },
          { push: [at.address] },
          { set: [at.address, many(0, 2, row)] },
        ]);
      },
      () => ({ [pick(['merge', 'merge', 'overwrite'])]: valueOf([schema]) }),
      () => FIRE,
      ...(context
        ? [() => ({ context: context() }), () => ({ context: context() })]
        : []),
    ])() ?? FIRE;
  return {
    schema,
    inject,
    initial: valueOf([schema]),
    ...(context && { context: context() }),
    steps: many(3, 6, step),
  };
}
