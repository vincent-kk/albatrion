/**
 * Print the forms for the origin `target-names`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/target-names.mjs`. A handler writes to an address whose names pass a field `s`,
 * and each name is a key, a position or nothing by the types the field takes and by what stands there just before the write.
 * `boundary-answers/` holds all of them. `missing` lists the inputs that report an entry without a place.
 *
 * field   what `s` takes
 * way     how the types reach `s`: in place, by a reference, by a piece without a condition, or by one whose condition holds;
 *         and a piece whose condition does not hold, which leaves `s` undeclared
 * held    what stands at `s`
 * names   the names of the address below `s`
 * before  an entry of the same return that comes first, or the formula of `s`
 * place   where `s` stands: at the root, in an object without a value, in a row, or in a definition that comes back to itself
 *
 * The forms under `new row` name a value of a row that the same return gives, with a condition around the list or in the row.
 */
import { lacksPlace } from '../lacks-place.mjs';

const N = { type: 'number' };
const object = (properties, type = 'object') => ({ type, properties });
const list = (items, more = {}) => ({ type: 'array', ...(items && { items }), ...more });
const give = (value) => ({ give: value });

const inner = object({ a: N });
const LISTS = { empty: [], list: [7, 8] };
const FIELDS = {
  number: [N, { number: 3 }],
  text: [{ type: 'string' }, { text: 'x' }],
  'truth value': [{ type: 'boolean' }, { truth: true }],
  null: [{ type: 'null' }, { null: null }],
  numbers: [list(N), LISTS],
  'nullable numbers': [{ ...list(N), type: ['array', 'null'] }, { null: null, list: [7, 8] }],
  'plain list': [list(), LISTS],
  'closed tuple': [{ type: 'array', prefixItems: [N] }, { list: [7, 8] }],
  'tuple of a number and rows': [list(inner, { prefixItems: [N] }), { list: [1, { a: 2 }] }],
  rows: [list(inner), { empty: [], rows: [{ a: 1 }, { a: 2 }] }],
  'rows of rows': [list(list(inner)), { rows: [[{ a: 1 }], []] }],
  object: [inner, { empty: {}, object: { a: 1 } }],
  'nullable object': [object({ a: N }, ['object', 'null']), { null: null, object: { a: 1 } }],
  'object of a list': [object({ a: list(N) }), { object: { a: [7, 8] } }],
  union: [{ ...object({ a: N }, ['object', 'array']), items: N }, { object: { a: 1 }, list: [7, 8] }],
  'nullable union': [{ ...object({ a: N }, ['object', 'array', 'null']), items: N }, { null: null, list: [7, 8] }],
};
const NAMES = ['/t', '/a', '/0', '/2', '/00', '/a/t', '/a/0', '/0/t', '/0/a', '/0/a/t', '/t/0', '/0/0/a/t'];
/** The entries that change what stands. */
const BEFORE = {
  nothing: undefined,
  'a list': give([4, 5]),
  'rows with values': give([{ a: 4 }, { t: 5 }]),
  'an object': give({ a: 6 }),
  clear: { clear: 1 },
};
const on = (piece, value) => ({ ...piece, controls: { active: `./on === ${value}` } });
/** Each way: the schema of the object around `s`, its definitions, and what applies there. */
const WAYS = {
  inline: (s) => [{ properties: { s } }, {}, s],
  reference: (s) => [{ properties: { s: { $ref: '#/$defs/S' } } }, { S: s }, s],
  piece: (s) => [{ properties: { s: { allOf: [s] } } }, {}, s],
  'chosen piece': (s) => [{ allOf: [on({ properties: { s } }, 1)] }, {}, s],
  'piece without effect': (s) => [{ allOf: [on({ properties: { s } }, 2)] }, {}, undefined],
};
/** Each place: the form around the object with `s`, its data, and the address of the object. */
const PLACES = {
  root: [(own) => own, (at) => at, ''],
  'object without a value': [(own) => object({ box: own }), () => ({}), '/box'],
  row: [(own) => object({ rows: list(own) }), (at) => ({ rows: [at] }), '/rows/0'],
};
const around = (own) => ({ ...own, type: 'object', properties: { on: N, ...own.properties } });
const forms = [];
const add = (name, [fieldName, field], way, place, held, before, names) => {
  const [own, $defs, applied] = WAYS[way](field);
  const [frame, wrap, at] = PLACES[place];
  const form = frame(around(own));
  const plain = frame(around(applied ? { properties: { s: applied } } : {}));
  const write = { ...(before && { [at + '/s']: before }), [at + '/s' + names]: 5, '/k': 6 };
  const inject = { '#/properties/go': [{ when: 1, write }] };
  const schema = { ...form, properties: { go: N, ...form.properties }, ...(Object.keys($defs).length && { $defs }) };
  const initial = { go: 0, ...wrap({ on: 1, ...(held !== undefined && { s: held }) }) };
  const isLacking = lacksPlace(plain, { ...initial, go: 1 }, [write]);
  const title = `target-names/${fieldName}/${name}`;
  forms.push({ name: title + '/write', schema, initial, inject, steps: [{ set: ['go', 1] }], missing: isLacking ? [1] : [] });
};
for (const [fieldName, [field, values]] of Object.entries(FIELDS))
  for (const [kept, held] of Object.entries({ none: undefined, ...values }))
    for (const names of NAMES) {
      const entry = [fieldName, field];
      add(`inline/root/${kept}/nothing${names}`, entry, 'inline', 'root', held, undefined, names);
      for (const way of ['reference', 'piece', 'chosen piece', 'piece without effect'])
        if (kept !== 'empty' && ['/t', '/0', '/a/t', '/0/a'].includes(names)) add(`${way}/root/${kept}/nothing${names}`, entry, way, 'root', held, undefined, names);
      for (const place of ['object without a value', 'row'])
        if (kept === 'none' && ['/t', '/0', '/a/t'].includes(names)) add(`inline/${place}/${kept}/nothing${names}`, entry, 'inline', place, held, undefined, names);
      for (const [title, before] of Object.entries(BEFORE))
        if (before && ['none', 'list', 'object', 'rows', 'number'].includes(kept) && ['/t', '/0', '/00', '/a/t', '/0/a/t'].includes(names)) add(`inline/root/${kept}/${title}${names}`, entry, 'inline', 'root', held, before, names);
    }
/**
 * A definition that comes back to itself by a property or by a list. An object without a value has every field below it, so
 * the model answers the property only where null ends it.
 */
const node = (next) => object({ v: N, next }, ['object', 'null']);
const DEEP = ['/v/t', '/next/t', '/next/v', '/next/v/t', '/next/next/v/t'];
const ROWS = ['/v/t', '/next/t', '/next/v', '/next/v/t', '/next/0/v', '/next/0/v/t', '/next/0/next/v'];
const RECURSIONS = {
  property: [{ $ref: '#/$defs/A' }, [['null', null, ['/v/t', '/next/v/t']], ['flat', { v: 1, next: null }, ['/v/t', '/next/v/t']], ['deep', { v: 1, next: { v: 2, next: null } }, DEEP]]],
  list: [list({ $ref: '#/$defs/A' }), [['none', undefined, ROWS], ['null', null, ROWS], ['flat', { v: 1 }, ROWS], ['deep', { v: 1, next: [{ v: 2 }] }, ROWS]]],
};
for (const [kind, [next, data]] of Object.entries(RECURSIONS))
  for (const [kept, held, targets] of data)
    for (const names of targets) {
      const schema = { ...object({ go: N, s: { $ref: '#/$defs/A' } }), $defs: { A: node(next) } };
      const write = { ['/s' + names]: 5, '/k': 6 };
      forms.push({ name: `target-names/recursion by a ${kind}/${kept}${names}/write`, schema, initial: { go: 0, ...(held !== undefined && { s: held }) }, inject: { '#/properties/go': [{ when: 1, write }] }, steps: [{ set: ['go', 1] }] });
    }
/**
 * A list an earlier entry of the return gives, and a name below a value of its new row. What declares the value stands in the
 * row, in a piece of the row whose condition holds, or in a piece around the list; one list or two use the definition of the
 * row, and the row stands at the list or in a list of a row.
 */
const V = { v: N };
const ROW_KINDS = {
  'in the row': object({ m: N, ...V }),
  'in a piece of the row': { ...object({ m: N }), allOf: [{ properties: V, controls: { active: './m === 1' } }] },
  'in a piece without a condition': { ...object({ m: N }), allOf: [{ properties: V }] },
};
const LIST_WAYS = {
  'in place': (s) => ({ properties: { s } }),
  'by a chosen piece': (s) => ({ allOf: [on({ properties: { s } }, 1)] }),
  'by a chosen piece beside another list': (s) => ({ properties: { s: { type: 'array' } }, allOf: [on({ properties: { s } }, 1)] }),
};
for (const [stated, row] of Object.entries(ROW_KINDS))
  for (const [way, own] of Object.entries(LIST_WAYS))
    for (const uses of ['one use', 'two uses'])
      for (const depth of ['row', 'row of a row'])
        for (const names of ['/v/t', '/v/0', '/u/t'])
          for (const held of ['none', 'a row']) {
            const R = { $ref: '#/$defs/R' };
            const isDeep = depth === 'row of a row';
            const s = isDeep ? list(object({ in: list(R) })) : list(R);
            const wrap = (value) => (isDeep ? [{ in: [value] }] : [value]);
            const at = isDeep ? '/s/0/in/0' : '/s/0';
            const schema = { ...around(own(s)), $defs: { R: row } };
            schema.properties = { go: N, ...schema.properties, ...(uses === 'two uses' && { o: list(R) }) };
            const write = { '/s': give(wrap({ m: 1, v: 3 })), [at + names]: 5, '/k': 6 };
            forms.push({ name: `target-names/new row/${stated}/${way}/${uses}/${depth}/${held}${names}/write`, schema, initial: { go: 0, on: 1, ...(held === 'a row' && { s: wrap({ m: 1, v: 2 }) }) }, inject: { '#/properties/go': [{ when: 1, write }] }, steps: [{ set: ['go', 1] }] });
          }
/** The formula of the field itself writes before the handler. */
for (const names of ['/t', '/0', '/a/t'])
  forms.push({ name: `target-names/formula${names}/write`, schema: object({ go: N, s: { ...N, controls: { derived: '../go * 2' } } }), initial: { go: 0 }, inject: { '#/properties/go': [{ when: 1, write: { ['/s' + names]: 5, '/k': 6 } }] }, steps: [{ set: ['go', 1] }], missing: [1] });
for (const form of forms) console.log(JSON.stringify(form));
