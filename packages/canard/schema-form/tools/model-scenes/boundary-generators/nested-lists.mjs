/**
 * Print the forms for the origin `nested-lists`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/nested-lists.mjs`. They are every nesting of a list (`L`), a tuple (`T`) and an
 * object (`O`) up to three deep, with the condition `/on === 1` at each level in turn, and two courses of inputs. Nothing is
 * drawn and `boundary-answers.jsonl` holds all of them, so a shape that is missing here is missing there on purpose.
 */
const DEPTH = 3;
const number = { type: 'number' };
const IF_ON = { controls: { active: '/on === 1' } };
/** Declare the levels from `at` on; the level `gated` states what it holds only under the condition. */
function declare(levels, at, gated) {
  if (at === levels.length) return number;
  const inner = declare(levels, at + 1, gated);
  const own = at === gated;
  if (levels[at] === 'O')
    return own
      ? { type: 'object', allOf: [{ ...IF_ON, properties: { a: inner } }] }
      : { type: 'object', properties: { a: inner } };
  const base =
    levels[at] === 'T'
      ? { type: 'array', prefixItems: [inner] }
      : { type: 'array' };
  return own
    ? { ...base, allOf: [{ ...IF_ON, items: inner }] }
    : { ...base, items: inner };
}
/** Fill the levels with distinct numbers; the lists at the levels of `wide` hold two entries, the others one. */
function fill(levels, at, wide, next) {
  if (at === levels.length) return next();
  if (levels[at] === 'O') return { a: fill(levels, at + 1, wide, next) };
  const count = wide.has(at) ? 2 : 1;
  return Array.from({ length: count }, () => fill(levels, at + 1, wide, next));
}
const counter = (value) => () => value++;
const shapes = [[]];
for (const levels of shapes)
  if (levels.length < DEPTH)
    for (const kind of 'LTO') shapes.push([...levels, kind]);
for (const levels of shapes.slice(1)) {
  const lists = levels.flatMap((kind, at) => (kind === 'O' ? [] : [at]));
  const widths = [...lists.map((at) => new Set([at])), new Set(lists)].slice(
    lists.length === 1 ? 1 : 0,
  );
  if (lists.length === 0) widths.splice(0, widths.length, new Set());
  for (let gated = -1; gated < levels.length; gated++) {
    const l = declare(levels, 0, gated);
    const schema =
      gated < 0
        ? {
            type: 'object',
            properties: { on: number },
            allOf: [{ ...IF_ON, properties: { l } }],
          }
        : { type: 'object', properties: { on: number, l } };
    for (const [index, wide] of widths.entries()) {
      const small = fill(levels, 0, new Set(), counter(1));
      const large = fill(levels, 0, wide, counter(11));
      const other = fill(levels, 0, wide, counter(31));
      const name =
        levels.join('') + '/' + (gated < 0 ? 'root' : gated) + '/' + index;
      const rows =
        levels[0] === 'O'
          ? []
          : [{ insert: ['l', 0, other[0]] }, { remove: ['l', 0] }];
      console.log(
        JSON.stringify({
          name: 'nested-lists/in/' + name,
          schema,
          initial: { l: small },
          steps: [
            { merge: { on: 1, l: large } },
            { set: ['on', 0] },
            { set: ['on', 1] },
            ...rows,
            { merge: { l: small } },
            { merge: { l: other } },
          ],
        }),
      );
      console.log(
        JSON.stringify({
          name: 'nested-lists/out/' + name,
          schema,
          initial: { on: 1, l: large },
          steps: [
            { merge: { on: 0, l: small } },
            { set: ['on', 1] },
            ...rows,
            { merge: { on: 0 } },
            ...(gated < 0 ? [] : rows),
            { merge: { on: 1, l: other } },
            { set: ['on', 0] },
          ],
        }),
      );
    }
  }
}
