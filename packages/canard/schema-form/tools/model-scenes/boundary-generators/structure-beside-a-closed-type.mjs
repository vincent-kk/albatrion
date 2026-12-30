/**
 * Print the forms of `structure-beside-a-closed-type` of the boundary table, one JSON object a line, without the answers of the
 * model: `node tools/model-scenes/boundary-generators/structure-beside-a-closed-type.mjs`. Nothing is drawn.
 *
 * `properties` or `items` tell what a field is, and an open branch beside them states a type only in a piece with a condition.
 * That type narrows the value while the piece applies and never picks the node, as it does without the branch around it. The names
 * list the keyword of the branch, the type in it, the structure, where the branch is written, and what stands beside it.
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
