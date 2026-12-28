import { createDice } from '../../../../../../tools/model-scenes/dice.mjs';
import { writeFileSync } from 'node:fs';
const number = { type: 'number' };
function form(seed) {
  const { chance, pick, count, many } = createDice(seed * 7919 + 13);
  const plain = (share = 0.3) => ({ ...number, ...(chance(share) && { default: pick([3, 7]) }) });
  const inner = ['../p === 1', '../p === 2', '/on === 1', '/on === 2', '/k === 1', '/k !== 1'];
  const own = ['./p === 1', './p === 2', '/on === 1', '/k === 1'];
  const when = (list) => ({ controls: { active: pick(list) } });
  const row = () => ({ type: 'object', properties: { p: plain(0.2), ...(chance(0.5) && { q: { ...plain(), ...when(inner) } }) }, ...(chance(0.5) && { allOf: [{ ...when(own), properties: { r: plain() } }] }) });
  const props = {
    p: plain(0.2),
    ...(chance(0.7) && { h: { ...plain(), ...when(inner) } }),
    ...(chance(0.6) && { l: { type: 'array', items: chance(0.7) ? row() : plain(), ...(chance(0.4) && when(inner)) } }),
    ...(chance(0.5) && { n: { type: 'object', properties: { p: plain(0.2), q: { ...plain(), ...(chance(0.7) && when(inner)) }, ...(chance(0.3) && { l: { type: 'array', items: row() } }) }, ...(chance(0.4) && when(inner)) } }),
  };
  const b = { type: chance(0.6) ? ['object', 'null'] : 'object', properties: props, ...(chance(0.6) && { allOf: [{ ...when(own), properties: { u: plain(), ...(chance(0.4) && { l: { items: { properties: { s: plain() } } } }) } }] }), ...(chance(0.25) && when(['/k === 1', '/k !== 1'])) };
  const digit = () => count(0, 2);
  const item = () => (props.l?.items.type === 'number' ? digit() : { p: digit(), ...(chance(0.5) && { q: digit() }), ...(chance(0.5) && { r: digit() }), ...(chance(0.3) && { s: digit() }) });
  const value = () => ({ ...(chance(0.7) && { p: digit() }), ...(props.h && chance(0.6) && { h: digit() }), ...(chance(0.4) && { u: digit() }), ...(props.l && chance(0.7) && { l: many(0, 2, item) }), ...(props.n && chance(0.7) && { n: { ...(chance(0.7) && { p: digit() }), ...(chance(0.6) && { q: digit() }), ...(props.n.properties.l && chance(0.6) && { l: many(1, 2, () => ({ p: digit(), q: digit(), r: digit() })) }) } }), ...(chance(0.2) && { z: digit() }) });
  const start = () => pick([undefined, null, null, value()]);
  const give = () => ({ '/b': { give: chance(0.85) ? value() : null } });
  const isCopied = chance(0.2);
  if (isCopied) b.controls = { ...b.controls, derived: '../src' };
  const schema = { type: 'object', properties: { on: number, k: plain(0.1), ...(isCopied && { src: { type: ['object', 'null'], properties: {} } }), b, ...(chance(0.4) && { see: { ...number, controls: { derived: pick(['../b/p + 1', '../b/h + 1', '../b/l/0/p + 1', '../b/n/q + 1']) } } }) } };
  const inject = isCopied ? undefined : { '#/properties/on': [{ when: 1, write: give() }, ...(chance(0.6) ? [{ when: 2, write: give() }] : [])] };
  const first = start();
  const field = (name, v) => (v === undefined ? {} : { [name]: v });
  const step = () => pick([
    ...Array(5).fill(isCopied ? { merge: { src: pick([value(), value(), null]) } } : { set: ['on', digit()] }),
    { set: ['k', digit()] }, { set: ['k', digit()] },
    { merge: { b: value() } }, { overwrite: { on: digit(), k: digit(), b: pick([null, value()]) } }, { delete: ['b'] },
    { merge: { on: 1, k: digit() } }, { merge: { on: digit(), b: null } },
    { set: [['b', 'p'], digit()] },
  ]);
  return { name: 'give-object/' + seed, schema, ...(inject && { inject }), initial: { ...(chance(0.8) && { on: isCopied ? digit() : pick([0, 0, 1]) }), ...(chance(0.5) && { k: digit() }), ...field('b', first), ...(isCopied && chance(0.5) && { src: value() }) }, steps: many(2, 5, step) };
}
writeFileSync(process.argv[2], Array.from({ length: Number(process.argv[3]) }, (_, i) => JSON.stringify(form(i + 1))).join('\n') + '\n');
