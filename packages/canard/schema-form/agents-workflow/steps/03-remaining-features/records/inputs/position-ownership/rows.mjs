import { writeFileSync } from 'node:fs';
const number = { type: 'number' };
const object = (properties, rest = {}) => ({ type: 'object', properties, ...rest });
const active = (condition) => ({ controls: { active: condition } });
const forms = [];
const specs = [];
const entries = {
  typed: [number, '7', 30],
  object: [object({ n: number }), { n: 8 }, { n: 31 }],
  tuple: [{ type: 'array', prefixItems: [number], items: number }, [9, 10], [32, 33]],
  null: [{ type: ['number', 'null'] }, null, 34],
};
for (const op of ['insert', 'remove', 'set', 'merge', 'overwrite'])
  for (const deep of [false, true])
    for (const [kind, block] of Object.entries({ null: null, number: 5, string: 'stop', array: [] }))
      for (const [shape, [type, sent, prior]] of Object.entries(entries)) {
        const whole = op === 'merge' || op === 'overwrite';
        const move = op === 'insert' || op === 'remove';
        const key = deep ? (whole ? ['shelf', 'rack'] : ['shelf', 0, 'rack']) : ['rack'];
        const at = '/' + key.join('/');
        const path = key.length === 1 ? key[0] : key;
        const row = object({
          open: number,
          part: { ...object({ token: type }), type: ['object', kind] },
        });
        const target = whole ? row : { ...row, ...active(at + '/0/open === 1') };
        const rack = {
          type: 'array',
          prefixItems: [row, target],
          ...(op !== 'insert' && { items: row }),
          ...(whole && active('/mode === 1')),
        };
        const wrap = (value) =>
          deep ? (whole ? { shelf: { rack: value } } : { shelf: [{ rack: value }] }) : { rack: value };
        const schema = object({
          ...(whole && { mode: number }),
          ...(deep
            ? { shelf: whole ? object({ rack }) : { type: 'array', items: object({ rack }) } }
            : { rack }),
        });
        const owner = { open: 1, part: { token: sent } };
        const head = { open: 0, part: { token: prior } };
        const name = ['rows', op, deep ? 'nested' : 'direct', kind, shape].join('/');
        const proposal = [head, owner];
        const command =
          op === 'insert'
            ? { insert: [path, 0, head] }
            : op === 'remove'
              ? { remove: [path, 0] }
              : op === 'set'
                ? { set: [path, proposal] }
                : { [op]: { mode: 0, ...wrap(proposal) } };
        const reveal = whole ? { set: ['mode', 1] } : { set: [[...key, 0, 'open'], 1] };
        for (const control of [false, true]) {
          const previous = { open: 0, part: control ? { token: prior } : block };
          const rows = [owner, previous, ...(op === 'remove' ? [owner] : [])];
          const initial = { ...(whole && { mode: 1 }), ...wrap(rows) };
          forms.push({
            name: name + (control ? '/prior-live' : '/first-only'),
            schema,
            initial,
            steps: [command, reveal],
          });
        }
        specs.push({ name, op, at, move, shape, expected: shape === 'typed' ? 7 : sent });
      }
const save = (file, list) =>
  writeFileSync(file, list.map((row) => JSON.stringify(row)).join('\n') + '\n');
save('rows.forms.jsonl', forms);
save('rows.index.jsonl', specs);
