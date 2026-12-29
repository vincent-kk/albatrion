/**
 * Print the forms of the origins `plain-literals`, `plain-tags` and `plain-targets`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/plain-forms.mjs`. Each states one plain setting in several spellings that mean
 * the same, and every combination of the axes is here.
 *
 * mode      no condition, a condition that holds at the load, or one that turns on later
 * place     the field stands in an object or in a row
 * spelling  written in place, by a reference, by a reference with a title beside it or by one that two fields share, by a
 *           reference before the field it leads to, or by an `allOf` piece
 */
const number = { type: 'number' };
const object = (properties) => ({ type: 'object', properties });
const list = (items) => ({ type: 'array', items });
const ref = ($ref) => ({ $ref });
const set = (path, value) => ({ set: [path, value] });
const atoms = [
  ['false', 'boolean', false, true],
  ['true', 'boolean', true, false],
  ['empty-text', 'string', '', 'blue'],
  ['null', ['string', 'null'], null, 'blue'],
  ['zero', 'number', 0, 2],
];
const modes = ['plain', 'open', 'turn'];
const places = ['property', 'row'];
const condition = '/on === 1';
function gate(schema, mode) {
  return mode === 'plain'
    ? schema
    : { ...schema, controls: { ...schema.controls, active: condition } };
}
function stepsFor(mode, first, second) {
  if (mode === 'plain') return [...first, ...second];
  if (mode === 'open') return [...first, set('on', 0), set('on', 1), ...second];
  return [set('on', 1), ...first, set('on', 0), set('on', 1), ...second];
}
/** Where the field stands: in an object, or in the first row of a list. Pointers lead to declarations, paths to that row. */
function placeOf(place) {
  const row = place === 'row';
  return {
    base: row ? '#/properties/rows/items' : '#/properties/box',
    at: (...tail) => [...(row ? ['rows', 0] : ['box']), ...tail],
    schema: (spec) => (row ? { rows: list(spec) } : { box: spec }),
    value: (data) => (row ? { rows: [data] } : { box: data }),
  };
}
function scene(
  name,
  mode,
  place,
  body,
  data,
  steps,
  { defs, inject = {}, extra = {}, source = {} } = {},
) {
  const p = placeOf(place);
  const on = mode === 'plain' ? {} : { on: number };
  const schema = object({ ...on, ...extra, ...p.schema(body) });
  if (defs) schema.$defs = defs;
  const initial = {
    ...(mode === 'plain' ? {} : { on: mode === 'open' ? 1 : 0 }),
    ...source,
    ...p.value(data),
  };
  return { name: 'plain-' + name.join('/'), schema, inject, initial, steps };
}
function restriction(key, value) {
  if (key === 'control-default') return { controls: { default: value } };
  return { [key]: key === 'enum' ? [value] : value };
}

/** A value of every type as `const`, `enum` or default, given or missing at the load. */
function* literals() {
  for (const [label, type, value, other] of atoms)
    for (const key of ['const', 'enum', 'default', 'control-default'])
      for (const loaded of [false, true])
        for (const mode of modes)
          for (const place of places)
            for (const style of ['inline', 'ref', 'ref-title', 'shared-ref']) {
              const decl = gate({ type, ...restriction(key, value) }, mode);
              const use = ref('#/$defs/V');
              const f =
                style === 'inline'
                  ? decl
                  : style === 'ref-title'
                    ? { ...use, title: 'Value' }
                    : use;
              const body = object(
                style === 'shared-ref' ? { f, peer: use } : { f },
              );
              const at = placeOf(place).at('f');
              const steps = stepsFor(mode, [set(at, other)], [set(at, value)]);
              yield scene(
                [
                  'literals',
                  key,
                  label,
                  loaded ? 'given' : 'missing',
                  mode,
                  place,
                  style,
                ],
                mode,
                place,
                body,
                loaded ? { f: value } : {},
                steps,
                { defs: style === 'inline' ? undefined : { V: decl } },
              );
            }
}

/** Two branches that a tag of every type chooses; a condition can stand on the first one as well. */
function* tags() {
  for (const [label, type, value, other] of atoms)
    for (const key of ['const', 'enum'])
      for (const choice of ['oneOf', 'anyOf'])
        for (const mode of modes)
          for (const place of places)
            for (const style of [
              'inline',
              'branch-ref',
              'kind-ref',
              'kind-allOf',
            ]) {
              const labelSchema = restriction(key, value);
              const kind =
                style === 'kind-ref'
                  ? ref('#/$defs/K')
                  : style === 'kind-allOf'
                    ? { allOf: [labelSchema] }
                    : labelSchema;
              const branch = gate(
                object({ kind, x: { ...number, default: 9 } }),
                mode,
              );
              const otherBranch = object({
                kind: restriction(key, other),
                y: { ...number, default: 6 },
              });
              const first =
                style === 'branch-ref' ? ref('#/$defs/Branch') : branch;
              const defs =
                style === 'branch-ref'
                  ? { Branch: branch }
                  : style === 'kind-ref'
                    ? { K: labelSchema }
                    : undefined;
              const body = {
                ...object({ kind: { type } }),
                controls: { discriminator: 'kind' },
                [choice]: [first, otherBranch],
              };
              const at = placeOf(place).at('kind');
              const steps = stepsFor(
                mode,
                [set(at, other), set(at, value)],
                [set(at, other), set(at, value)],
              );
              yield scene(
                ['tags', key, label, choice, mode, place, style],
                mode,
                place,
                body,
                { kind: value },
                steps,
                { defs },
              );
            }
}

/**
 * The declaration that `b` refers to stands at `a`. The engine takes no formula at the root of a row and no handler at the root
 * of a piece, so the field `f` below carries those, and the pointer still ends at the row or the piece.
 */
function targetOf(where, feature, field) {
  const item = where === 'items' || where === 'prefixItems';
  const nested =
    where !== 'properties' &&
    (!item || feature === 'derived' || feature === 'inject');
  const definition = nested ? object({ f: field }) : field;
  const seed = nested ? { f: 3 } : 3;
  const suffix =
    where === 'properties'
      ? ''
      : where === 'items'
        ? '/items'
        : '/' + where + '/0';
  const a =
    where === 'properties'
      ? definition
      : where === 'items'
        ? list(definition)
        : where === 'prefixItems'
          ? { type: 'array', prefixItems: [definition], items: number }
          : { type: 'object', [where]: [definition] };
  return { a, definition, suffix, nested, seed: item ? [seed] : seed };
}
/** A formula, a default, a condition or a handler that comes by a reference to another place of the form. */
function* targets() {
  for (const where of [
    'properties',
    'items',
    'prefixItems',
    'allOf',
    'oneOf',
    'anyOf',
  ])
    for (const feature of ['derived', 'default', 'active', 'inject'])
      for (const mode of modes)
        for (const place of places)
          for (const style of ['inline', 'ref', 'ref-first', 'ref-title']) {
            const p = placeOf(place);
            const field = gate(
              feature === 'derived'
                ? { ...number, controls: { derived: '/s + 1' } }
                : feature === 'active'
                  ? { ...number, default: 0, controls: { active: true } }
                  : feature === 'default'
                    ? { ...number, default: 7 }
                    : number,
              mode,
            );
            const { a, definition, suffix, nested, seed } = targetOf(
              where,
              feature,
              field,
            );
            const ptr = p.base + '/properties/a' + suffix;
            const b =
              style === 'inline'
                ? definition
                : style === 'ref-title'
                  ? { ...ref(ptr), title: 'Copy' }
                  : ref(ptr);
            const body = object(style === 'ref-first' ? { b, a } : { a, b });
            const extra = {},
              source = {},
              inject = {};
            const data = { a: seed, ...(nested ? { b: {} } : {}) };
            const destination = p.at('b', ...(nested ? ['f'] : []));
            if (feature === 'inject') {
              extra.out = number;
              const rows = [{ write: { '/out': { add: 1 } } }];
              const tail = nested ? '/properties/f' : '';
              inject[ptr + tail] = rows;
              if (style === 'inline')
                inject[p.base + '/properties/b' + tail] = rows;
            }
            if (feature === 'derived') {
              extra.s = number;
              source.s = 3;
            }
            const steps =
              feature === 'derived'
                ? stepsFor(
                    mode,
                    [set('s', 5)],
                    [set(destination, 23), set('s', 8)],
                  )
                : stepsFor(mode, [set(destination, 11)], [set(destination, 0)]);
            yield scene(
              ['targets', where, feature, mode, place, style],
              mode,
              place,
              body,
              data,
              steps,
              { extra, source, inject },
            );
          }
}

for (const make of [literals, tags, targets])
  for (const form of make()) console.log(JSON.stringify(form));
