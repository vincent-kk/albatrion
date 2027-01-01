/**
 * Print the forms of `structure-beside-a-closed-type` of the boundary table, one JSON object a line, without the answers of the
 * model: `node tools/model-scenes/boundary-generators/structure-beside-a-closed-type.mjs`. Nothing is drawn.
 *
 * `properties` or `items` tell what a field is, and an open branch beside them states a type only in a piece with a condition.
 * That type narrows the value while the piece applies and never picks the node, as it does without the branch around it. The names
 * list the keyword of the branch, the type in it, the structure, where the branch is written, and what stands beside it. Behind
 * `across` two pieces of the form write the field, the branch in one and the structure in the other: the names list the branch, the
 * structure, the place of the field, and the order of the pieces.
 */
const NUMBER = { type: 'number' };
const TYPES = { null: { type: 'null' }, number: NUMBER, text: { type: 'string' }, boolean: { type: 'boolean' } };
const STRUCTURES = { fields: [{ properties: { x: NUMBER } }, { x: 2 }], rows: [{ items: NUMBER }, [2]] };
const WRITTEN = {
  'on the field': (structure, branches) => ({ ...branches, ...structure }),
  'in a piece before': (structure, branches) => ({ allOf: [branches, structure] }),
  'in a piece after': (structure, branches) => ({ allOf: [structure, branches] }),
};
const closed = (name, piece) => ({ allOf: [{ ...piece, controls: { active: `/${name} === 1` } }] });
/**
 * What stands beside the branch: other branches of its keyword, or another keyword. A type that is stated without a condition in
 * every branch of a keyword narrows the field always, so it decides before the structure.
 */
const BESIDE = {
  nothing: [[], {}],
  'a closed text': [[closed('d', { type: 'string' })], {}],
  'an open number': [[NUMBER], {}],
  'a keyword of a closed text': [[], [closed('d', { type: 'string' })]],
  'a keyword of a number': [[], [NUMBER]],
};
const OTHER = { oneOf: 'anyOf', anyOf: 'oneOf' };
const turn = (name, value) => ({ set: [[name], value] });

for (const keyword of ['oneOf', 'anyOf'])
  for (const [said, type] of Object.entries(TYPES))
    for (const [name, [structure, given]] of Object.entries(STRUCTURES))
      for (const [where, write] of Object.entries(WRITTEN))
        for (const [beside, [others, rest]] of Object.entries(BESIDE)) {
          const branches = { [keyword]: [closed('c', type), ...others], ...(rest.length && { [OTHER[keyword]]: rest }) };
          const p = write(structure, branches);
          console.log(
            JSON.stringify({
              name: `structure-beside-a-closed-type/${keyword}/${said}/${name}/${where}/${beside}`,
              schema: { type: 'object', properties: { c: NUMBER, d: NUMBER, p } },
              initial: { p: given },
              steps: [turn('c', 1), turn('c', 0), { overwrite: { c: 1, p: given } }, turn('d', 1), turn('c', 0), turn('d', 0), { overwrite: { p: 5 } }],
            }),
          );
        }

const ACROSS = {
  ...Object.fromEntries(
    ['oneOf', 'anyOf'].flatMap((keyword) =>
      Object.entries(TYPES).map(([said, type]) => [`${keyword} ${said}`, { [keyword]: [closed('c', type)] }]),
    ),
  ),
  'anyOf in oneOf': { oneOf: [{ anyOf: [closed('c', NUMBER)] }] },
};
const STRUCTURES_ACROSS = {
  ...STRUCTURES,
  'typed fields': [{ type: 'object', properties: { x: NUMBER } }, { x: 2 }],
  'fields in a piece': [{ allOf: [{ properties: { x: NUMBER } }] }, { x: 2 }],
};
const PLACES = {
  'a field': [(p) => p, (value) => value],
  'a row': [(p) => ({ type: 'array', items: p }), (value) => [value]],
  'a tuple': [(p) => ({ type: 'array', prefixItems: [p], items: NUMBER }), (value) => [value]],
};
const ORDERS = {
  'branch first': (branch, structure) => [branch, structure],
  'structure first': (branch, structure) => [structure, branch],
  'title first': (branch, structure, title) => [title, branch, structure],
  'title between': (branch, structure, title) => [branch, title, structure],
  'structure under a condition': (branch, structure) => [branch, { ...structure, controls: { active: './d === 1' } }],
  'structure in a closed piece': (branch, structure, title, both) => [both],
};
for (const [said, branch] of Object.entries(ACROSS))
  for (const [name, [structure, given]] of Object.entries(STRUCTURES_ACROSS))
    for (const [place, [put, give]] of Object.entries(PLACES))
      for (const [order, arrange] of Object.entries(ORDERS)) {
        const write = (p) => ({ properties: { p: put(p) } });
        const p = give(given);
        const both = write({ ...branch, allOf: [{ ...structure, controls: { active: '/d === 1' } }] });
        console.log(
          JSON.stringify({
            name: `structure-beside-a-closed-type/across/${said}/${name}/${place}/${order}`,
            schema: { type: 'object', properties: { c: NUMBER, d: NUMBER }, allOf: arrange(write(branch), write(structure), write({ title: 'P' }), both) },
            initial: { p },
            steps: [turn('c', 1), turn('c', 0), { overwrite: { c: 1, p } }, turn('d', 1), turn('c', 0), turn('d', 0), { overwrite: { p: give(5) } }],
          }),
        );
      }
