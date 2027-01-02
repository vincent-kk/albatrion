import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const number = { type: 'number' };
const shape = (properties, more = {}) => ({ type: 'object', properties, ...more });
const list = (items) => ({ type: 'array', items });
const gate = (active) => ({ controls: { active } });
const oldKinds = { null: null, number: 5, string: 'locked', array: [] };
const values = {
  numeric: [number, 7, 31],
  converted: [number, '8', '32'],
  nullable: [{ type: ['number', 'null'] }, null, 33],
  record: [shape({ n: number }), { n: 9 }, { n: 34 }],
  sequence: [list(number), [10, 11], [35, 36]],
  tuple: [
    { type: 'array', prefixItems: [shape({ n: number })], items: number },
    [{ n: 12 }, 13],
    [{ n: 37 }, 38],
  ],
};
const experiments = [];
const entries = [];
for (const leaves of [false, true])
  for (const change of ['merge', 'overwrite'])
    for (const [kind, obstacle] of Object.entries(oldKinds))
      for (const placement of ['direct', 'nested', 'root-fragment', 'position'])
        for (const [payload, [slot, given, old]] of Object.entries(values)) {
          const name = [
            leaves ? 'owner-leaves' : 'fragment-leaves',
            change,
            kind,
            placement,
            payload,
          ].join('/');
          const position = placement === 'position';
          const wrap = (box) => (placement === 'nested' ? { shelf: { box } } : { box });
          const path = placement === 'nested' ? '/shelf/box' : '/box';
          const drive = (mode) => (position ? { switches: [mode] } : { mode });
          const active = position ? '/switches/0 === 1' : '/mode === 1';
          const owner = shape({ pin: number }, { type: ['object', kind], ...gate('/show === 1') });
          const field = { properties: { token: slot } };
          const extra =
            placement === 'root-fragment'
              ? { allOf: [{ ...gate(active), properties: { box: field } }] }
              : {};
          if (placement !== 'root-fragment') owner.allOf = [{ ...gate(active), ...field }];
          const schema = shape(
            {
              show: number,
              ...(position ? { switches: list(number) } : { mode: number }),
              ...(placement === 'nested' ? { shelf: shape({ box: owner }) } : { box: owner }),
            },
            extra,
          );
          const command = {
            [change]: { ...drive(0), show: leaves ? 0 : 1, ...wrap({ pin: 1, token: given }) },
          };
          const reactivate = position ? { set: [['switches', 0], 1] } : { set: ['mode', 1] };
          const steps = [command, ...(leaves ? [{ set: ['show', 1] }] : []), reactivate];
          for (const control of [false, true]) {
            const initial = {
              ...drive(1),
              show: 1,
              ...wrap(control ? { pin: 0, token: old } : obstacle),
            };
            entries.push({
              name: name + (control ? '/prior-live' : '/first-only'),
              schema,
              initial,
              steps,
            });
          }
          experiments.push({
            name,
            leaves,
            change,
            kind,
            placement,
            payload,
            path,
            given,
            expected: payload === 'converted' ? 8 : given,
          });
        }
assert.equal(entries.length, 768);
const save = (file, rows) =>
  writeFileSync(file, rows.map((row) => JSON.stringify(row)).join('\n') + '\n');
save('pairs.forms.jsonl', entries);
save('index.jsonl', experiments);
