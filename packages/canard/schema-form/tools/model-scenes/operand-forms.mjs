import { createDice } from './dice.mjs';

/**
 * Conditions that compare the type of a value with `typeof`, or a property of a value they read.
 * Some fragments change the type of the field they read, and rows carry the same conditions.
 * @param {number} seed
 */
export function createOperandForm(seed) {
  const { pick, chance, count, many } = createDice(seed * 65537 + 103);
  const number = { type: 'number' };
  const text = { type: 'string' };
  const union = { type: ['string', 'number'] };
  const record = { type: 'object', properties: { a: number, t: text } };
  const equality = () => pick([' === ', ' !== ']);
  const typeTest = (path, names) => `typeof ${path}${equality()}'${pick(names)}'`;
  const propertyTest = (path, name, literals) => `(${path}).${name}${equality()}${pick(literals)}`;

  /** A test of the outer fields; `up` leads from the condition to the form. */
  const outerTest = (up) =>
    pick([
      () => typeTest(up + 'u', ['string', 'number', 'undefined']),
      () => typeTest(up + 'n', ['object', 'number', 'undefined']),
      () => typeTest(up + 'flag', ['boolean', 'undefined']),
      () => typeTest(up + pick(['o', 'rows']), ['object', 'string', 'undefined']),
      () => propertyTest(up + 'o', 'a', ['1', '2', 'undefined']),
      () => propertyTest(up + 'o', 't', ["'x'", 'undefined']),
      () => propertyTest(up + 'o', 'extra', ['1', 'undefined']),
      () => propertyTest(up + pick(['u', 'n']), 'a', ['1', 'undefined']),
    ])();
  const joined = (test, other) => test + (chance(0.3) ? ' && ' + other() : '');
  /** A fragment that reads a union and may narrow that same union. */
  const selfTyping = (name, up) => ({
    controls: {
      active: joined(typeTest('./' + name, ['string', 'number', 'undefined']), () => up + 'on' + pick([' === 1', ' !== 1'])),
    },
    properties: chance(0.6) ? { [name]: pick([number, text]) } : { w: { ...number, default: 5 } },
  });
  const field = (test) => ({ ...number, default: count(1, 9), controls: { active: test } });

  const row = {
    type: 'object',
    properties: {
      v: union,
      o: record,
      seen: field(
        joined(
          pick([() => typeTest('../v', ['string', 'number', 'undefined']), () => propertyTest('../o', 'a', ['1', 'undefined'])])(),
          () => outerTest(pick(['/', '../../../'])),
        ),
      ),
    },
    ...(chance(0.5) && { allOf: [selfTyping('v', '/')] }),
  };
  const schema = {
    type: 'object',
    properties: {
      on: number,
      flag: { type: 'boolean' },
      u: chance(0.3) ? { ...union, options: { omitEmpty: false } } : union,
      n: { type: ['number', 'null'] },
      o: record,
      rows: { type: 'array', items: row },
      p: field(joined(outerTest(pick(['/', '../'])), () => outerTest('../'))),
      ...(chance(0.4) && { q: field(outerTest('../')) }),
    },
    ...(chance(0.5) && { allOf: [selfTyping('u', './')] }),
  };

  const word = () => pick(['x', 'y', '3', '', 1, 2]);
  const object = () => ({
    ...(chance(0.7) && { a: count(1, 2) }),
    ...(chance(0.4) && { t: pick(['x', 'y']) }),
    ...(chance(0.3) && { extra: 1 }),
  });
  const entry = () => ({ ...(chance(0.8) && { v: word() }), ...(chance(0.6) && { o: object() }) });
  const values = () => ({
    ...(chance(0.6) && { on: count(0, 1) }),
    ...(chance(0.5) && { flag: chance(0.5) }),
    ...(chance(0.7) && { u: word() }),
    ...(chance(0.7) && { n: pick([null, 1]) }),
    ...(chance(0.7) && { o: object() }),
    ...(chance(0.7) && { rows: many(0, 2, entry) }),
  });
  const step = () =>
    pick([
      () => ({ set: ['u', word()] }),
      () => ({ set: ['n', pick([null, 1])] }),
      () => ({ set: ['on', count(0, 1)] }),
      () => ({ set: ['o', object()] }),
      () => ({ set: [['o', 'a'], count(1, 2)] }),
      () => ({ push: ['rows', entry()] }),
      () => ({ insert: ['rows', 0, entry()] }),
      () => ({ remove: ['rows', 0] }),
      () => ({ set: [['rows', 0, 'v'], word()] }),
      () => ({ delete: [pick(['flag', 'u', 'n', 'o', 'rows'])] }),
      () => ({ [pick(['merge', 'overwrite'])]: values() }),
    ])();
  return { schema, initial: values(), steps: many(3, 6, step) };
}
