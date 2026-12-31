/**
 * Print random forms of `pieces-of-one-declaration` of the boundary table, one JSON object a line, without the answers of the model:
 * `node pieces-of-one-declaration.mjs <first seed> <count>`. One declaration of the field `k` has rows and names in its own `allOf`, so one
 * condition brings or takes both.
 *
 * condition     on the field itself (`field`), on the piece around it (`piece`), or none
 * pieces        rows or a fixed place, and names, with or without a default, in either order, sometimes under a further condition, and
 *               sometimes with a third piece: a type, another layout, or only a title
 * beside        sometimes a second declaration of the field under another condition
 * place         `k` at the root or in a row
 * inputs        turned conditions, a merge, a write at the field, and an inserted row, with a list, an object, null, a number or nothing
 */
import { createDice } from '../dice.mjs';

const [first, count] = process.argv.slice(2).map(Number);
const N = { type: 'number' };
for (let seed = first; seed < first + count; seed++) {
  const { pick, chance } = createDice(seed);
  const inRow = chance(0.3);
  const at = inRow ? '.' : '';
  const L = {
    rows: () => ({ items: N }),
    'rows d': () => ({ items: { ...N, default: 55 } }),
    places: () => ({ prefixItems: [N] }),
    names: () => ({ properties: { e: N } }),
    'names d': () => ({ properties: { e: { ...N, default: 4 } } }),
    array: () => ({ type: 'array' }),
    object: () => ({ type: 'object' }),
    nullable: () => ({ type: ['object', 'null'], properties: { e: N } }),
    title: () => ({ title: 'k' }),
  };
  const gate = () => pick([`${at}/t === 1`, `${at}/t !== 1`]);
  const piece = (l, p = 0.3) =>
    chance(p) ? { ...l, controls: { active: gate() } } : l;
  const ps = [
    piece(L[pick(['rows', 'rows', 'rows d', 'places'])](), 0.2),
    piece(L[pick(['names', 'names', 'names d'])](), 0.2),
  ];
  if (chance(0.4)) ps.push(piece(L[pick(Object.keys(L))](), 0.7));
  if (chance(0.5)) ps.reverse();
  const own = {
    ...(chance(0.15) && { title: 'own' }),
    ...(chance(0.1) ? L[pick(['rows', 'names'])]() : {}),
    allOf: ps,
  };
  const how = pick(['field', 'field', 'piece', 'piece', 'none']);
  const on = `${at}/on === 1`;
  const pieces = [
    how === 'field'
      ? { properties: { k: { ...own, controls: { active: on } } } }
      : how === 'piece'
        ? { controls: { active: on }, properties: { k: own } }
        : { properties: { k: own } },
  ];
  if (chance(0.25))
    pieces.push({
      controls: { active: gate() },
      properties: {
        k: L[pick(['title', 'rows', 'names', 'array', 'object'])](),
      },
    });
  if (chance(0.5)) pieces.reverse();
  const holder = { type: 'object', properties: { on: N, t: N }, allOf: pieces };
  const val = () =>
    pick([undefined, [7], [7, 8], { e: 7 }, { f: 3 }, null, 5, [], {}]);
  const make = () => {
    const k = val();
    return {
      on: pick([0, 1, 1]),
      t: pick([0, 1]),
      ...(k !== undefined && { k }),
    };
  };
  const rows = inRow ? [make(), ...(chance(0.5) ? [make()] : [])] : 0;
  const initial = inRow ? { rows } : make();
  const schema = inRow
    ? { type: 'object', properties: { rows: { type: 'array', items: holder } } }
    : holder;
  const steps = Array.from({ length: pick([2, 3, 4]) }, () => {
    const o = pick([
      'on',
      'on',
      't',
      't',
      'merge',
      'merge',
      'set',
      ...(inRow ? ['insert'] : []),
    ]);
    if (o === 'on' || o === 't')
      return { set: [inRow ? ['rows', 0, o] : o, pick([0, 1])] };
    if (o === 'insert') return { insert: ['rows', 0, make()] };
    const v = val();
    if (
      o === 'set' &&
      v !== undefined &&
      (typeof v !== 'object' || !v || Array.isArray(v))
    )
      return { set: [inRow ? ['rows', 0, 'k'] : 'k', v] };
    return { merge: inRow ? { rows: [make()] } : make() };
  });
  console.log(
    JSON.stringify({
      name: `pieces-of-one-declaration/${how}/${seed}`,
      schema,
      initial,
      steps,
    }),
  );
}
