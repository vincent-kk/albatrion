/**
 * Print the forms of `small-ways` or `drawn-ways` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/ways-to-a-definition.mjs <small-ways | drawn-ways>`. A form that comes twice is
 * printed once; both origins share the draw, so `drawn-ways` leaves out what `small-ways` has.
 *
 * Definitions `D0`, `D1` and so on each bring the one before by two or more ways, with no property between, so one field gets a
 * definition several times. The names list what varies:
 *
 * place    where the field stands: a leaf, an object, the root, a row, or an object one property further down (`below`)
 * channel  what shows which way counts: a default, a formula, a handler, `omitEmpty`, types, or two handlers of names in one rank
 * ways     how a definition brings the one before, for each level (`COMBINE`)
 * mask     which ways have a condition: 1 the first, 2 the second, 4 the last definition, 8 those between
 * pattern  which of them state a setting beside the reference: 1 the first, 2 the second, 4 those between; drawn forms only
 *
 * An `if` stands in `engineSchema` and its handlers in `engineInject`: the model has no validator, so it gets the same condition as
 * an `active` around each side.
 */
const NUMBER = { type: 'number' };
const PLACES = ['leaf', 'object', 'root', 'row', 'below'];
const CHANNELS = ['default', 'formula', 'handler', 'omit', 'type', 'rank'];
const TYPES = [['number', 'string', 'null'], ['number', 'string'], 'number', 'string', ['string', 'null'], ['number', 'null']];
const NAMES = ['f', 'g', 'h'];
/** The parts of a definition: a setting is stated and a condition set for each on its own. */
const FIRST = 1;
const SECOND = 2;
const BETWEEN = 4;
const LAST = 8;

const refer = (name) => ({ $ref: `#/$defs/${name}` });
const when = (part, active) => {
  part.controls = { ...part.controls, active };
  return part;
};

let seed = 9411167;
/** One sequence for the whole run: every form depends on the ones before it. */
const draw = (limit) => {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return Math.floor((seed / 4294967296) * limit);
};
const pick = (list) => list[draw(list.length)];

/** How a definition brings the one before it, `name`, by the pieces `first` and `second`. */
const COMBINE = {
  ref: (part, { name, second }) => Object.assign(part, refer(name), { allOf: [second] }),
  allOf: (part, { first, second }) => (part.allOf = [first, second]),
  oneOf: (part, { first, second }) => (part.oneOf = [first, second]),
  anyOf: (part, { first, second }) => (part.anyOf = [first, second]),
  selectedOne: (part, { first, second }) => (part.oneOf = [when(first, '/a !== 1'), when(second, '/a !== 0')]),
  selectedAny: (part, { first, second }) => (part.anyOf = [when(first, '/a !== 1'), when(second, '/a !== 0')]),
  if: (part, { name, first, second }) =>
    Object.assign(part, {
      if: { properties: { kind: { const: 1 } }, required: ['kind'] },
      then: first,
      else: second,
      allOf: [refer(name)],
    }),
  tag: (part, { first, second }) => {
    part.controls = { ...part.controls, discriminator: 'kind' };
    part.properties = { ...part.properties, kind: NUMBER };
    first.properties = { kind: { ...NUMBER, enum: [0, 1] }, ...first.properties };
    second.properties = { kind: { ...NUMBER, enum: [2] }, ...second.properties };
    part.oneOf = [first, second];
  },
  one: (part, { first, second }) => Object.assign(part, { oneOf: [first], allOf: [second] }),
  any: (part, { first, second }) => Object.assign(part, { anyOf: [first], allOf: [second] }),
  nested: (part, { name, first, second }) =>
    Object.assign(part, {
      oneOf: [{ anyOf: [first, second] }, { allOf: [refer(name)] }],
      allOf: [when(refer(name), '/b === 1')],
    }),
  mixed: (part, { first, second }) => (part.anyOf = [first, when(second, '/a === 1')]),
  branch: (part, { first, second }) => Object.assign(part, { oneOf: [first], anyOf: [second] }),
  repeat: (part, { name, first, second }) =>
    (part.allOf = [{ oneOf: [first] }, when({ anyOf: [second] }, '/b === 1'), when(refer(name), '/a === 2')]),
  dag: (part, { level, first, second }) => {
    part.allOf = [first, { ...refer(`D${draw(level)}`), allOf: [second] }];
    if (level > 1) Object.assign(part, refer(`D${draw(level)}`));
  },
};
const WAYS = Object.keys(COMBINE);

/** The conditions of the parts, each behind its bit of the mask. */
const CONDITIONS = {
  [FIRST]: [1, '/a !== 1'],
  [SECOND]: [2, '/a !== 0'],
  [LAST]: [4, '/a !== 2'],
  [BETWEEN]: [8, '/b === 1'],
};

function create(place, channel, ways, mask, pattern, isDrawn) {
  const isLeaf = place === 'leaf';
  const isBelow = place === 'below';
  /** The schemas that have a handler, with the number it writes. */
  const handled = new Map();
  /** The fields that get a value, in the order in which the settings name them. */
  const names = new Set();
  let settings = 0;

  const state = (part) => {
    const number = ++settings;
    const target = isBelow ? ((part.properties ??= {}).x ??= { type: 'object', properties: {} }) : part;
    const setting = { ...NUMBER };
    if (channel === 'type') setting.type = pick(TYPES);
    if (channel === 'default') setting.default = number;
    if (channel === 'formula') setting.controls = { derived: `/v + ${number}` };
    if (channel === 'omit') Object.assign(setting, { type: 'string', options: { omitEmpty: number % 2 === 0 } });
    const isHandled = channel === 'handler' || channel === 'rank';
    if (isLeaf) {
      const controls = { ...part.controls, ...setting.controls };
      Object.assign(part, setting);
      if (Object.keys(controls).length) part.controls = controls;
      if (isHandled) handled.set(part, number);
      return;
    }
    if (isHandled) handled.set(setting, number);
    const properties = (target.properties ??= {});
    const name = channel === 'rank' ? pick(NAMES) : 'm';
    if (isDrawn && draw(3) === 0 && channel === 'rank') properties[pick(NAMES)] = NUMBER;
    properties[name] = setting;
    names.add(name);
    if (channel === 'rank' && isDrawn && draw(2)) properties[pick(NAMES)] ??= NUMBER;
  };
  /** Write one part of a definition: a reference to `name`, or the body of a definition. */
  const write = (name, role, level = 0) => {
    const part = name ? refer(name) : {};
    if (!isLeaf) part.type = 'object';
    if (pattern & role || role === LAST) state(part);
    const [bit, active] = CONDITIONS[role];
    if (mask & bit && (role !== BETWEEN || level < ways.length)) when(part, active);
    return part;
  };

  const D0 = write(null, LAST);
  if (!isLeaf) (D0.properties ??= {}).marker = NUMBER;
  const $defs = { D0 };
  ways.forEach((way, index) => {
    const name = `D${index}`;
    const [first, second] = [write(name, FIRST), write(name, SECOND)];
    const level = index + 1;
    const part = write(null, BETWEEN, level);
    COMBINE[way](part, { name, level, first, second });
    $defs[`D${level}`] = part;
  });

  const top = refer(`D${ways.length}`);
  const leafType = channel === 'type' ? ['number', 'string', 'null'] : channel === 'omit' ? 'string' : 'number';
  const field = isLeaf ? { type: leafType, ...top } : { type: 'object', properties: { kind: NUMBER }, allOf: [top] };
  const properties = { a: NUMBER, b: NUMBER, v: NUMBER, out: NUMBER };
  if (place === 'root') properties.kind = NUMBER;
  else if (place === 'row') properties.r = { type: 'array', items: field };
  else properties.p = field;
  const schema = { type: 'object', properties, $defs, ...(place === 'root' && { allOf: [top] }) };

  const inject = {};
  const collect = (value, pointer) => {
    if (!value || typeof value !== 'object') return;
    if (handled.has(value)) inject[pointer] = [{ write: { '/out': handled.get(value) } }];
    for (const [key, child] of Object.entries(value)) collect(child, `${pointer}/${key}`);
  };
  collect(schema, '#');

  const offset = isDrawn ? draw(3) : 0;
  const give = (step) => {
    const a = (step + offset) % 3;
    const v = 10 + step;
    const raw = { omit: '', type: [5, 'u', null, 9][step], handler: v, rank: v }[channel];
    const own = Object.fromEntries([...names].map((name) => [name, raw]));
    const host = { kind: a, ...(isBelow ? { x: own } : own) };
    return {
      a,
      b: a === 1 ? 0 : 1,
      v,
      ...(place === 'root' ? host : place === 'row' ? { r: [host] } : { p: isLeaf ? raw : host }),
    };
  };
  const [initial, ...inputs] = [0, 1, 2, 3].map(give);
  const form = { schema, initial, steps: inputs.map((overwrite) => ({ overwrite })) };
  if (Object.keys(inject).length) form.inject = inject;
  return ways.includes('if') ? writeIfAsConditions(form) : form;
}

/** Give the model each side of an `if` as an `allOf` piece with the same condition, at the same place in the order. */
function writeIfAsConditions({ schema, inject, ...form }) {
  const moved = {};
  const rewrite = (part, from, to) => {
    if (!part || typeof part !== 'object') return part;
    if (inject?.[from]) moved[to] = inject[from];
    const result = Array.isArray(part) ? [] : {};
    for (const [key, value] of Object.entries(part))
      if (!['if', 'then', 'else'].includes(key)) result[key] = rewrite(value, `${from}/${key}`, `${to}/${key}`);
    for (const side of part.if ? ['then', 'else'] : []) {
      if (!part[side]) continue;
      const list = (result.allOf ??= []);
      const inner = rewrite(part[side], `${from}/${side}`, `${to}/allOf/${list.length}/allOf/0`);
      list.push(when({ allOf: [inner] }, `./kind ${side === 'then' ? '===' : '!=='} 1`));
    }
    return result;
  };
  const answered = rewrite(schema, '#', '#');
  return { schema: answered, ...form, engineSchema: schema, ...(inject && { engineInject: inject, inject: moved }) };
}

const [origin] = process.argv.slice(2);
const seen = new Set();
/** Print a form of the wanted origin, unless one like it came before. */
function print(from, name, form) {
  const text = JSON.stringify(form);
  if (seen.has(text)) return;
  seen.add(text);
  if (from === origin) console.log(JSON.stringify({ name: `${from}/${name}`, ...form }));
}

const allowsWay = (place, way) => place !== 'leaf' || (way !== 'if' && way !== 'tag');
for (const place of PLACES)
  for (const way of WAYS.slice(0, -1))
    for (const channel of CHANNELS)
      for (let mask = 0; mask < 8; mask++)
        if (allowsWay(place, way) && (channel !== 'rank' || place !== 'leaf'))
          print('small-ways', [place, channel, way, mask].join('/'), create(place, channel, [way], mask, FIRST | SECOND | BETWEEN, false));

const drawn = new Set();
while (drawn.size < 1500) {
  const index = drawn.size;
  const channel = CHANNELS[index % CHANNELS.length];
  const place = pick(channel === 'rank' ? PLACES.slice(1) : PLACES);
  const allowed = WAYS.filter((way) => allowsWay(place, way));
  const ways = Array.from({ length: 1 + draw(3) }, () => pick(allowed));
  const [mask, pattern] = [draw(16), draw(8)];
  const form = create(place, channel, ways, mask, pattern, true);
  const text = JSON.stringify(form);
  if (drawn.has(text)) continue;
  drawn.add(text);
  print('drawn-ways', [place, channel, ways.join('-'), mask, pattern, index].join('/'), form);
}
