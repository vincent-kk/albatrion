/**
 * Print the forms drawn for the origin `shared-targets`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/shared-targets.mjs`. Several references lead to one definition, each with
 * something beside it. The definition is one declaration for all of them: its formula and its handler do not run again when
 * another way opens, and what is written by hand stays until the last way ends. What stands beside a reference applies and
 * ends with that reference.
 */
const number = { type: 'number' };
const nullable = (more) => ({ type: ['object', 'null'], ...more });
const when = (active, piece) => ({ controls: { active }, ...piece });
/** What the definition gives its field `z`, and what a reference states for the same field where it does. */
const rules = {
  formula: { own: { controls: { derived: '/v + 20' } }, beside: { controls: { derived: '/v + 50' } } },
  handler: { own: { handled: 2 }, beside: { handled: 5 } },
  default: { own: { default: 2 }, beside: { default: 5 } },
};
/** What stands beside a reference to the object that has `z`. */
const besides = {
  title: (_, at) => ({ title: `way ${at}` }),
  field: (_, at) => ({ properties: { [`y${at}`]: number } }),
  rule: (rule) => ({ properties: { z: { ...number, ...rule.beside } } }),
  last: (rule, at) => (at ? { properties: { z: { ...number, ...rule.beside } } } : {}),
};
/** Where the object lies, and how an input reaches its `z`. */
const holders = {
  row: { place: (use) => ({ m: { type: 'array', items: use } }), start: { m: [{}] }, at: ['p', 'm', 0] },
  tuple: { place: (use) => ({ m: { type: 'array', prefixItems: [use] } }), start: { m: [{}] }, at: ['p', 'm', 0] },
  level: { place: (use) => ({ m: use }), start: { m: { m: null } }, at: ['p', 'm'], recurs: true },
};
/** The inputs after the load, while the first way alone is open. */
const turns = {
  second: [{ b: 1 }, { a: 0 }, { a: 1 }, { b: 0 }],
  swap: [{ a: 0, b: 1 }, { a: 1, b: 0 }, { a: 0 }, { b: 1 }],
};

for (const [ruleName, rule] of Object.entries(rules))
  for (const [holder, { place, start, at, recurs }] of Object.entries(holders))
    for (const [besideName, beside] of Object.entries(besides))
      for (const [turn, inputs] of Object.entries(turns)) {
        // The model ends such a form at its structure limit and gives no answer.
        if (recurs && turn === 'swap') continue;
        const D = nullable({
          properties: { z: { ...number, ...rule.own }, ...(recurs && { m: { $ref: '#/$defs/D' } }) },
        });
        const ways = ['/a === 1', '/b === 1'].map((active, way) =>
          when(active, { properties: place({ $ref: '#/$defs/D', ...beside(rule, way) }) }),
        );
        const schema = {
          type: 'object',
          properties: { a: number, b: number, v: number, out: number, p: nullable({ allOf: ways }) },
          $defs: { D },
        };
        const inject = {};
        /** Move each handler to the table the model reads. */
        const collect = (node, path) => {
          if (typeof node !== 'object' || node === null) return;
          if (node.handled) inject[path] = [{ write: { '/out': node.handled } }];
          delete node.handled;
          for (const [key, child] of Object.entries(node)) collect(child, path + '/' + key);
        };
        const copy = JSON.parse(JSON.stringify(schema));
        collect(copy, '#');
        const edit = { set: [[...at, 'z'], 9] };
        const now = { a: 1, b: 0 };
        const steps = [
          edit,
          ...inputs.flatMap((input, index) => {
            Object.assign(now, input);
            // The field is there to be edited while a way is open.
            const canEdit = index % 2 === 0 && (now.a === 1 || now.b === 1);
            return [{ merge: { ...input, out: 0 } }, canEdit ? edit : { merge: { v: index + 2 } }];
          }),
        ];
        const name = ['shared-targets', ruleName, holder, besideName, turn].join('/');
        const initial = { a: 1, b: 0, v: 1, out: 0, p: start };
        console.log(
          JSON.stringify({ name, schema: copy, initial, steps, ...(Object.keys(inject).length && { inject }) }),
        );
      }
