/**
 * Print the forms for the origin `fold`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/folded-writes.mjs`. They are every small form in which two entries of one
 * wave meet at a field: what the field takes, what it holds, two or three entries in every order, from one handler or from
 * several, as a load, which protects what it brought, or as a write. Lists of lists, lists in rows and rows with a default
 * are among the fields. For these an entry also meets, one to three waves later, what an earlier one gave, and for the
 * others one wave later: their names end in `later`. The names with `recursion` give a value to a recursive field, then
 * change it in the next wave; the model settles fewer than half of them. `missing` lists the inputs that report a position
 * no list has, folded here over plain data, for one wave.
 * There are 185,827 forms, 113,477 of them in one wave. `boundary-answers.jsonl` holds the smallest form of each combination
 * of entries in one plain list or object that was once wrong, a few others by even steps, and for nested lists, later waves
 * and recursions the smallest forms that show each pair of: the field, what it holds, the first entry, the second entry,
 * how the entries are divided among handlers and waves, and the input.
 * Left out: a decimal name where an object stands. There it is a key, which `Answers.lean` cannot spell.
 */
const number = { type: 'number' };
const object = (properties, type = 'object') => ({ type, properties });
const give = (value) => ({ give: value });
const clear = { clear: 1 };
const KNOWN = { when: 99, write: { '/go': give(Object.fromEntries('go ho io t u v w k a b in rows box s'.split(' ').map((name) => [name, 0]))) } };

const row = object({ a: number });
const LIST_ENTRIES = {
  'two rows': ['', give([{ a: 4 }, { t: 5 }])], 'one row': ['', give([{ a: 6, t: { v: 1 } }])], 'no row': ['', give([])], null: ['', give(null)], clear: ['', clear],
  'row 0': ['/0', give({ a: 7 })], 'row 1': ['/1', give({ t: 8 })], 'row 2': ['/2', give({ a: 9 })], 'null row': ['/0', give(null)], 'clear row': ['/1', clear],
  'name in 0': ['/0/a', 10], 'name in 1': ['/1/a', 11], 'key in 1': ['/1/t', 12], 'below key in 0': ['/0/t/v', 13], 'clear key in 1': ['/1/t', clear], 'key of the list': ['/t', 14],
};
const LEAF_ENTRIES = {
  'two rows': ['', give([4, 5])], 'one row': ['', give([6])], 'no row': ['', give([])], null: ['', give(null)], clear: ['', clear],
  'row 0': ['/0', 7], 'row 1': ['/1', 8], 'row 2': ['/2', 9], 'clear row': ['/1', clear], 'key in 1': ['/1/t', 12], 'below in 0': ['/0/t/v', 13],
};
const OBJECT_ENTRIES = {
  'a field': ['', give({ a: 4 })], 'a key': ['', give({ t: { v: 5 } })], both: ['', give({ a: 6, t: 7, in: { b: 1 } })], empty: ['', give({})], null: ['', give(null)], clear: ['', clear], list: ['', give([3])],
  field: ['/a', 8], 'clear field': ['/a', clear], 'null field': ['/a', give(null)], key: ['/t', 9], 'object key': ['/t', give({ v: 10, w: 11 })], 'clear key': ['/t', clear], 'below key': ['/t/v', 12], 'clear below key': ['/t/v', clear],
  inner: ['/in', give({ b: 13 })], 'inner field': ['/in/b', 14], 'inner key': ['/in/u', 15],
};
const ROWS = { none: undefined, empty: [], one: [{ a: 1 }], two: [{ a: 1, t: { u: 2 } }, { a: 2 }] };
const NUMBERS = { none: undefined, empty: [], one: [1], two: [1, 2] };
const OBJECTS = { none: undefined, empty: {}, field: { a: 1 }, all: { a: 1, t: { u: 2 }, in: { b: 3 } } };
const nullable = (field) => ({ ...field, type: [field.type, 'null'] });
const inner = object({ b: number });
const REGIONS = {
  rows: [{ type: 'array', items: row }, ROWS, LIST_ENTRIES],
  'nullable rows': [nullable({ type: 'array', items: { ...row, type: ['object', 'null'] } }), { ...ROWS, null: null }, LIST_ENTRIES],
  'first row': [{ type: 'array', prefixItems: [row] }, ROWS, LIST_ENTRIES],
  'plain rows': [{ type: 'array' }, ROWS, LIST_ENTRIES],
  'undeclared rows': [undefined, ROWS, LIST_ENTRIES],
  numbers: [{ type: 'array', items: number }, NUMBERS, LEAF_ENTRIES],
  'plain numbers': [{ type: 'array' }, NUMBERS, LEAF_ENTRIES],
  object: [object({ a: number, in: inner }), OBJECTS, OBJECT_ENTRIES],
  'nullable object': [object({ a: number, in: inner }, ['object', 'null']), { ...OBJECTS, null: null }, OBJECT_ENTRIES],
  'half object': [object({ a: number }), OBJECTS, OBJECT_ENTRIES],
  'bare object': [object({}), OBJECTS, OBJECT_ENTRIES],
  'undeclared object': [undefined, OBJECTS, OBJECT_ENTRIES],
};
/** A field that takes an object and a list; a decimal name is written only after a list was given or stands. */
const both = { type: ['object', 'array'], properties: { a: number }, items: number };
const UNION_ENTRIES = { list: ['', give([5, 6])], short: ['', give([7])], object: ['', give({ a: 8, t: 9 })], clear: ['', clear], 'row 0': ['/0', 10], 'row 1': ['/1', 11], name: ['/a', 12], key: ['/t', 13] };
REGIONS.union = [both, { none: undefined, object: { a: 1, t: 2 }, list: [1, 2] }, UNION_ENTRIES];
REGIONS['nullable union'] = [{ ...both, type: ['object', 'array', 'null'] }, { none: undefined, null: null, object: { a: 1, t: 2 }, list: [1, 2] }, { ...UNION_ENTRIES, null: ['', give(null)] }];
/** A list of objects inside another list: `wrap` puts it there and `at` leads to it. A row appears one step after its list. */
const listNested = (wrap, at) => [
  { none: undefined, one: wrap([{ a: 1 }]), two: wrap([{ a: 1, t: { u: 2 } }, {}]) },
  {
    'a row': ['', give(wrap([{ a: 4 }]))], 'an empty row': ['', give(wrap([{}]))], 'a row with a key': ['', give(wrap([{ t: { u: 5 } }]))], 'an empty list': ['', give(wrap([]))], 'no row': ['', give([])], null: ['', give(null)], clear: ['', clear],
    'inner list': [at, give([{ a: 6 }, { t: 7 }])], 'clear inner list': [at, clear], 'null inner list': [at, give(null)],
    'inner row': [at + '/0', give({ a: 8 })], 'second inner row': [at + '/1', give({ t: 9 })], 'clear inner row': [at + '/0', clear], 'null inner row': [at + '/0', give(null)],
    'field of a row': [at + '/0/a', 10], 'clear field of a row': [at + '/0/a', clear], 'key of a row': [at + '/0/t', 11], 'below key of a row': [at + '/0/t/v', 12], 'clear key of a row': [at + '/0/t', clear],
  },
];
const listOf = (items) => ({ type: 'array', items });
const NESTED = {
  'rows in rows': [listOf(listOf(row)), ...listNested((list) => [list], '/0')],
  'nullable rows in rows': [listOf(nullable(listOf(nullable(row)))), ...listNested((list) => [list], '/0')],
  'rows in rows in rows': [listOf(listOf(listOf(row))), ...listNested((list) => [[list]], '/0/0')],
  'rows in an object in rows': [listOf(object({ l: listOf(row) })), ...listNested((list) => [{ l: list }], '/0/l')],
  'rows in an object in rows in rows': [listOf(listOf(object({ l: listOf(row) }))), ...listNested((list) => [[{ l: list }]], '/0/0/l')],
  'plain rows in rows': [listOf({ type: 'array' }), ...listNested((list) => [list], '/0')],
};
/** Fields that appear with a default of their own beside what the entries give them. The model takes empty containers only. */
const RESTED = {
  'rows, each an empty object by default': [listOf({ ...row, default: {} }), ROWS, LIST_ENTRIES],
  'rows in rows, each list empty by default': [listOf({ ...listOf(row), default: [] }), ...listNested((list) => [list], '/0')],
  'rows in rows, each row empty by default': [listOf(listOf({ ...row, default: {} })), ...listNested((list) => [list], '/0')],
  'rows in rows in rows, each row empty by default': [listOf(listOf(listOf({ ...row, default: {} }))), ...listNested((list) => [[list]], '/0/0')],
  'object with a default inside': [nullable(object({ a: number, in: { ...object({ b: { ...number, default: 3 } }), default: {} } })), { none: undefined, null: null }, { ...OBJECT_ENTRIES, 'below inner key': ['/in/u/w', 16], 'inner object key': ['/in', give({ u: { w: 17 }, t: 18 })] }],
};
Object.assign(REGIONS, NESTED, RESTED);
/** The kind of a value along a sequence of entries, to leave out a decimal name over an object. */
const isSpelled = (held, entries) => {
  let isObject = held !== null && typeof held === 'object' && !Array.isArray(held);
  for (const [suffix, value] of entries) {
    if (suffix === '') isObject = value.give !== undefined && value.give !== null && typeof value.give === 'object' && !Array.isArray(value.give);
    else if (/^\/\d/.test(suffix)) { if (isObject) return false; } else isObject = true;
  }
  return true;
};
const PLACES = { root: ['/s', (field) => (field ? { s: field } : {}), (value) => (value === undefined ? {} : { s: value })], box: ['/box/s', (field) => ({ box: object(field ? { a: number, s: field } : { a: number }) }), (value) => (value === undefined ? {} : { box: { a: 1, s: value } })] };

/** Tell whether an entry names a position its list lacks, folding all entries over plain data; nothing is protected here. */
const lacks = (data, writes) => {
  let isLacking = false;
  const put = (held, [name, ...rest], value) => {
    if (name === undefined) return value;
    if (/^\d+$/.test(name) && !(held !== null && typeof held === 'object' && !Array.isArray(held))) {
      const list = Array.isArray(held) ? [...held] : [];
      if (Number(name) >= list.length) { isLacking = true; return list; }
      list[name] = put(list[name], rest, value);
      return list;
    }
    const record = held !== null && typeof held === 'object' && !Array.isArray(held) ? held : {};
    return { ...record, [name]: put(record[name], rest, value) };
  };
  for (const write of writes)
    for (const [to, value] of Object.entries(write)) {
      const given = typeof value === 'object' ? value.give : value;
      data = put(data, to.replace(/^(\.\/\.\.|\.\.|\/?\.)*\//, '').split('/').filter((name) => name && !/^\.+$/.test(name)), given);
    }
  return isLacking;
};
const forms = [];
const add = (name, place, field, held, entries, split) => {
  const [path, properties, load] = PLACES[place];
  const handlers = ['go', 'ho', 'io'];
  const inject = {};
  let writes = handlers.map(() => ({}));
  entries.forEach(([suffix, value], index) => {
    const write = writes[split ? index : 0];
    const target = path + suffix;
    let spelled = target;
    while (spelled in write) spelled = './..' + (spelled.startsWith('.') ? '/.' + spelled.slice(4) : target);
    write[spelled] = value;
  });
  writes = writes.slice(0, split ? entries.length : 1);
  writes.forEach((write, index) => { inject['#/properties/' + handlers[index]] = [{ when: 1, write }, KNOWN]; });
  const fired = Object.fromEntries(writes.map((_, index) => [handlers[index], 1]));
  const schema = object({ ...Object.fromEntries(Object.keys(fired).map((key) => [key, number])), ...properties(field) });
  const initial = load(held);
  const isLacking = lacks({ ...initial, ...fired }, writes);
  const [atLoad, atStep] = isLacking ? [[0], [1]] : [[], []];
  if (held !== undefined) forms.push({ name: name + '/load', schema, initial: { ...fired, ...initial }, inject, steps: [], missing: atLoad });
  forms.push({ name: name + '/write', schema, initial, inject, steps: [{ merge: fired }], missing: atStep });
};
for (const [region, [field, data, entries]] of Object.entries(REGIONS))
  for (const [kept, held] of Object.entries(data)) {
    const list = Object.entries(entries);
    for (const [one, first] of list) {
      if (isSpelled(held, [first])) add(`fold/${region}/${kept}/${one}`, 'root', field, held, [first], false);
      for (const [two, second] of list) {
        if (!isSpelled(held, [first, second])) continue;
        const name = `fold/${region}/${kept}/${one} + ${two}`;
        add(name, 'root', field, held, [first, second], false);
        add(name + '/two handlers', 'root', field, held, [first, second], true);
        if (kept === 'two' || kept === 'all' || kept === 'none') add(name + '/in a box', 'box', field, held, [first, second], false);
      }
    }
  }
/** Three entries, from the entries that change what a later one meets. */
const THREE = { rows: ['one row', 'no row', 'clear', 'row 1', 'key in 1', 'below key in 0'], 'plain rows': ['one row', 'clear', 'row 1', 'key in 1', 'below key in 0'], 'half object': ['a key', 'null', 'clear', 'field', 'below key', 'clear key'], object: ['both', 'null', 'inner field', 'inner key', 'below key'], union: ['list', 'object', 'clear', 'row 1', 'key'] };
for (const [region, names] of Object.entries(THREE)) {
  const [field, data, entries] = REGIONS[region];
  for (const [kept, held] of Object.entries(data))
    for (const one of names) for (const two of names) for (const three of names) {
      const all = [one, two, three].map((name) => entries[name]);
      if (isSpelled(held, all)) add(`fold/${region}/${kept}/${one} + ${two} + ${three}/three handlers`, 'root', field, held, all, true);
    }
}
/** An entry that meets, one to three waves later, what an entry gave to a nested list: its rows appear in the waves between. */
const defaulted = { ...row, properties: { a: { ...number, default: 6 } } };
const calculated = { ...row, properties: { a: { ...number, controls: { derived: '/go * 2' } } } };
const LATER = {
  ...NESTED,
  ...RESTED,
  'rows with a default in rows': [listOf(listOf(nullable(defaulted))), ...NESTED['rows in rows'].slice(1)],
  'rows with a formula in rows': [listOf(listOf(nullable(calculated))), ...NESTED['rows in rows'].slice(1)],
  'rows in rows, no row by default': [{ ...listOf(listOf(row)), default: [] }, { none: undefined }, NESTED['rows in rows'][2]],
};
const NULL_AND_ROW = { 'null and row': ['', give([null, { b: 1 }])] };
/** Fields met one wave later only. */
const NEXT = {
  ...Object.fromEntries(['rows', 'nullable rows', 'first row', 'plain rows', 'undeclared rows', 'numbers', 'object', 'nullable object', 'undeclared object', 'union', 'nullable union'].map((region) => [region, REGIONS[region]])),
  'rows with a default': [listOf(nullable({ ...defaulted, properties: { ...defaulted.properties, b: number } })), ROWS, { ...LIST_ENTRIES, ...NULL_AND_ROW }],
  'rows with a formula': [listOf(nullable({ ...calculated, properties: { ...calculated.properties, b: number } })), ROWS, { ...LIST_ENTRIES, ...NULL_AND_ROW }],
  'list in an object': [object({ p: number, l: listOf(number) }), { none: undefined, one: { p: 1, l: [1] } }, { all: ['', give({ p: 2, l: [0] })], list: ['/l', give([3, 4])], shorter: ['/l', give([])], row: ['/l/0', 5], clear: ['', clear], 'clear list': ['/l', clear], null: ['', give(null)], field: ['/p', 6], 'without a list': ['', give({ p: 7 })] }],
};
const LATER_KNOWN = { when: 99, write: { '/go': give(Object.fromEntries('go n1 n2 n3 a b in l p s t u v w'.split(' ').map((name) => [name, 0]))) } };
for (const [region, [field, data, entries]] of [...Object.entries(LATER), ...Object.entries(NEXT)])
  for (const kept of ['none', 'one', 'field', 'null', 'list', 'object'].filter((name) => name in data))
    for (const [one, first] of Object.entries(entries)) for (const [two, second] of Object.entries(entries)) for (const waves of region in NEXT ? [1] : [1, 2, 3]) {
      const chain = ['go', 'n1', 'n2', 'n3'].slice(0, waves + 1);
      if (!isSpelled(data[kept], [first, second])) continue;
      const inject = Object.fromEntries(chain.map((key, index) => ['#/properties/' + key, [{ when: 1, write: { ...(index === 0 && { ['/s' + first[0]]: first[1] }), ...(index === waves ? { ['/s' + second[0]]: second[1] } : { ['/' + chain[index + 1]]: 1 }) } }, ...(index === 0 ? [LATER_KNOWN] : [])]]));
      const schema = object({ ...Object.fromEntries(chain.map((key) => [key, number])), s: field });
      const initial = data[kept] === undefined ? {} : { s: data[kept] };
      const name = `fold/${region}/${kept}/${one} + ${two}/${waves} later`;
      forms.push({ name: name + '/load', schema, initial: { go: 1, ...initial }, inject, steps: [] }, { name: name + '/write', schema, initial, inject, steps: [{ merge: { go: 1 } }] });
    }
/** A recursive field: how the recursion goes on, where the field stands and what the first wave gives it. */
const ref = (name) => ({ $ref: '#/$defs/' + name });
const node = (properties) => object({ v: number, ...properties }, ['object', 'null']);
const RECURSIONS = {
  object: ['next', { node: node({ next: ref('node') }) }, [null, { next: null }, { v: 1, next: { v: 2, next: null } }, {}]],
  'object with a default': ['next', { node: node({ d: { ...number, default: 6 }, next: ref('node') }) }, [null, { next: null }, { v: 1, next: null }, {}]],
  'object with a formula': ['next', { node: node({ d: { ...number, controls: { derived: '/s * 2' } }, next: ref('node') }) }, [null, { next: null }, { v: 1, next: { next: null } }]],
  list: ['kids', { node: node({ kids: listOf(ref('node')) }) }, [null, { kids: [null] }, { kids: [{ v: 1 }, null] }, { kids: null }]],
  'two definitions': ['b', { node: node({ b: ref('other') }), other: object({ w: { ...number, default: 7 }, next: ref('node') }, ['object', 'null']) }, [null, { b: null }, { b: { next: null } }, { v: 1 }]],
};
const RECURSION_PLACES = {
  'in rows': [{ rows: listOf(ref('node')) }, { rows: [] }, '/rows', '/rows/0', (value) => [value]],
  'where null stands': [{ x: ref('node') }, { x: null }, '/x', '/x', (value) => value],
  'where nothing stands': [{ x: ref('node') }, {}, '/x', '/x', (value) => value],
  'in a box': [{ box: object({ x: ref('node') }) }, {}, '/box/x', '/box/x', (value) => value],
};
const RECURSION_KNOWN = { when: 99, write: { '/s': give(Object.fromEntries('s h v w d x rows next kids b t box'.split(' ').map((name) => [name, 0]))) } };
for (const [kind, [below, $defs, values]] of Object.entries(RECURSIONS))
  for (const [place, [properties, initial, list, at, wrap]] of Object.entries(RECURSION_PLACES))
    for (const value of values) {
      const isList = kind === 'list';
      const seconds = {
        alone: undefined,
        null: { [at]: give(null) },
        'one level': { [at]: give({ v: 3, [below]: isList ? [null] : null }) },
        key: { [at + '/t']: 5 },
        'below it': isList ? { [at + '/kids']: give([{ v: 9 }]) } : { [`${at}/${below}/v`]: 9 },
        clear: { [at]: clear },
      };
      for (const [two, second] of Object.entries(seconds)) {
        const inject = { '#/properties/s': [{ when: 1, write: { [list]: give(wrap(value)), ...(second && { '/h': 1 }) } }, RECURSION_KNOWN], ...(second && { '#/properties/h': [{ when: 1, write: second }] }) };
        const schema = { ...object({ s: number, h: number, ...properties }), $defs };
        const name = `fold/recursion, ${kind}/${place}/${JSON.stringify(value)} + ${two}/${second ? '1 later' : 'alone'}`;
        forms.push({ name: name + '/load', schema, initial: { ...initial, s: 1 }, inject, steps: [] }, { name: name + '/write', schema, initial, inject, steps: [{ merge: { s: 1 } }] });
      }
    }
for (const form of forms) console.log(JSON.stringify(form));
