/**
 * Print the forms of `tag-rule` of the boundary table, one JSON object a line: the tag of a branch declares a rule of its
 * own, and the branch is chosen, left or never chosen. Run with
 * node tools/model-scenes/boundary-generators/tag-rules.mjs.
 * The model does not settle two of them, `active` with the tag 0 at the load, so the table leaves them out.
 */
const number = { type: 'number' };
const rules = {
  derived: { controls: { derived: '../v + 1' } },
  default: { default: 0 },
  'control default': { controls: { default: 0 } },
  active: { controls: { active: '../v === 1' } },
  none: {},
};
const loads = {
  'no tag': { p: { v: 1 } },
  none: {},
  'tag 0': { p: { kind: 0 } },
  'tag 1': { p: { kind: 1 } },
};
const steps = [
  { set: [['p', 'v'], 1] },
  { set: [['p', 'kind'], 0] },
  { set: [['p', 'v'], 2] },
  { set: [['p', 'kind'], 1] },
  { overwrite: { p: { v: 1 } } },
];
for (const [title, rule] of Object.entries(rules))
  for (const place of ['own', 'branches'])
    for (const [load, initial] of Object.entries(loads)) {
      const p = {
        type: 'object',
        // The tag is declared beside the branches too, or in them alone.
        properties: { v: number, ...(place === 'own' ? { kind: number } : {}) },
        controls: { discriminator: 'kind' },
        oneOf: [
          { properties: { kind: { ...number, const: 0, ...rule } } },
          { properties: { kind: { ...number, const: 1 }, b: number } },
        ],
      };
      console.log(
        JSON.stringify({
          name: `tag-rule/${title}/${place}/${load}`,
          schema: { type: 'object', properties: { p, q: number } },
          initial,
          steps,
        }),
      );
    }
