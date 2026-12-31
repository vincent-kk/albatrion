/**
 * Print the forms of `rows-or-names` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/rows-or-names.mjs`. Nothing is drawn.
 *
 * One piece gives the field `k` rows and another one gives it names, each under a condition, and neither states a type. A third piece
 * can state one under a condition of its own. Only forms are printed in which no value of `u` and `v` lets both apply without the type,
 * told by trying every value: the engine has to open each of them, however its conditions are written. The model reads no
 * negation such as `!(./u === 1)`, so none is here. The names list the condition of the rows, that of the names, and the type with its
 * condition.
 */
const NUMBER = { type: 'number' };
const give = (k) => ({ properties: { k } });
const CONDITIONS = {
  always: [undefined, () => true],
  'u is 1': ['./u === 1', (u) => u === 1],
  'u is not 1': ['./u !== 1', (u) => u !== 1],
  'u is not 2': ['./u !== 2', (u) => u !== 2],
  'v is 1': ['./v === 1', (u, v) => v === 1],
  'u and v are 1': ['./u === 1 && ./v === 1', (u, v) => u === 1 && v === 1],
  'u from the root is not 1': ['/u !== 1', (u) => u !== 1],
};
const VALUES = [1, 2, 3].flatMap((u) => [1, 2].map((v) => [u, v]));
const when = (condition, piece) => {
  const [active] = CONDITIONS[condition];
  return active ? { ...piece, controls: { active } } : piece;
};
const holds = (condition, [u, v]) => CONDITIONS[condition][1](u, v);
const names = Object.keys(CONDITIONS);
const types = [undefined, ...['array', 'object'].flatMap((type) => names.map((condition) => [type, condition]))];
for (const rows of names)
  for (const named of names)
    for (const typed of types) {
      const [type, condition] = typed ?? [];
      const both = VALUES.filter((values) => holds(rows, values) && holds(named, values));
      if (both.some((values) => !typed || !holds(condition, values))) continue;
      const pieces = [when(rows, give({ items: NUMBER })), when(named, give({ properties: { e: NUMBER } }))];
      if (typed) pieces.push(when(condition, give({ type })));
      const [u, v] = both[0] ?? VALUES.find((values) => holds(rows, values)) ?? [1, 1];
      console.log(
        JSON.stringify({
          name: `rows-or-names/${rows}/${named}/${typed ? `${type} if ${condition}` : 'no type'}`,
          schema: { type: 'object', properties: { u: NUMBER, v: NUMBER }, allOf: pieces },
          initial: { u, v, k: type === 'object' ? { e: 7 } : [7] },
          steps: [{ set: ['u', u === 1 ? 2 : 1] }, { set: ['v', v === 1 ? 2 : 1] }, { set: ['u', u] }],
        }),
      );
    }
