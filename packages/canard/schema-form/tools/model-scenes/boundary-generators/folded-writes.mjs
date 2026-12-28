/**
 * Print the forms for the origin `fold`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/folded-writes.mjs`. They are every small form in which two entries of one
 * wave meet at a field: what the field takes, what it holds, two or three entries in every order, from one handler or from
 * several, as a load, which protects what it brought, or as a write. `missing` lists the inputs that report a position no
 * list has, folded here over plain data. There are 63,231 of them. `boundary-answers.jsonl` holds the smallest form of
 * each combination of entries that was once wrong, and a few others by even steps.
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
for (const form of forms) console.log(JSON.stringify(form));
