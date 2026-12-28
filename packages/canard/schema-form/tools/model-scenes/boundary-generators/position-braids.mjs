/**
 * Print the forms drawn for the origin `position-braids`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/position-braids.mjs`. The two forms of a pair, `left` and `right`, differ in the
 * one thing the rule in their name decides. `boundary-answers.jsonl` holds a part of them.
 */
import { createDice } from '../dice.mjs';
import {
  array,
  derive,
  flag,
  form,
  fragment,
  guard,
  number,
  object,
  options,
  rules,
  set,
  text,
} from './position-catalog.mjs';

/** Every rule has 160 pairs up to this seed, without those that repeat a form known before. */
const LAST_SEED = 1654;

/** Generate a matched pair. Dice are consumed before changing the single experimental factor. */
function createPositionPair(seed) {
  const { pick, count, chance } = createDice(seed * 65537 + 17093);
  const law = Object.keys(rules)[(seed - 1) % 10];
  const index = count(0, 2);
  const at = '/rack/' + index;
  const value = at + '/rate';
  const rate = count(1, 7);
  const ticket = count(11, 47);
  count(0, 1); // Keep the next draw at the same offset for every replayed seed.
  const useMember = chance(0.5);
  const trimmed = chance(0.5);
  const empty = chance(0.5);
  const typed = chance(0.5);
  const edge = pick(['before', 'at', 'after']);
  const boxed = chance(0.5);
  const rows = Array.from({ length: index }, (_, position) => ({
    rate: rate + position + 2,
  }));
  const own = pick([
    '../rate',
    '/rack/' + index + '/rate',
    '../../' + index + '/rate',
  ]);
  const order = chance(0.5);
  const column = pick(['extra', 'code', 'raw']);
  const operand = useMember ? '(' + at + ').rate' : value;
  const probe = operand + ' === ' + rate;
  const base = object({ rate: number });
  const sentinel = { rate: rate + 1 };

  const placed = (row, ending = []) => [...rows, row, ...ending];
  const item = (fields = {}, rest = {}) =>
    object({ rate: number, ...fields }, rest);
  const list = (row, more = {}) =>
    array(row, {
      ...options(trimmed, empty),
      ...(typed && { prefixItems: [...rows.map(() => base), row] }),
      ...more,
    });
  const initial = (rack, more = {}) => ({ rack, ...more });
  const make = (rack, fields, start, steps, more = {}) =>
    form(order ? { rack, ...fields } : { ...fields, rack }, start, steps, more);
  const put = (row) => ({ insert: ['rack', index, row] });
  const remove = { remove: ['rack', index] };
  const off = set('mode', 0);
  const on = set('mode', 1);
  const permit = '/mode === 1';
  const replace = (rack, extra = {}) => ({ merge: { rack, ...extra } });
  const after = placed({ rate: rate }, boxed ? [{}] : []);
  const other = placed({ rate: rate + 1 });

  const cycle = seed % 40 === 0;
  const conditional = (active, fields) => ({
    allOf: [fragment(active, { rack: array(object(fields)) })],
  });
  const build = (alternate) => {
    switch (law) {
      case 'A': {
        const address = alternate ? '(' + at + ').rate' : value;
        const row = item(
          { mirror: flag(own + ' === ' + rate, ticket) },
          { type: ['object', 'null'] },
        );
        return make(
          list(row),
          { result: flag(address + ' !== ' + rate, ticket) },
          initial(boxed ? placed(null) : rows),
          [put({ rate }), remove, replace(placed({}))],
        );
      }
      case 'S': {
        const row = item({
          rate: { ...number, default: rate },
          copy: derive('../rate + 1'),
        });
        const test = probe;
        return make(
          list(row),
          { seen: flag(test) },
          initial(boxed ? placed(null) : []),
          [
            replace(placed(alternate ? { rate } : {}), { result: ticket }),
            replace(other),
            replace(after),
          ],
          { allOf: [fragment(test, { result: number })] },
        );
      }
      case 'L': {
        const row = item(
          { leaf: guard(permit, { ...number, default: rate }) },
          { type: alternate ? ['object', 'null'] : 'object' },
        );
        return make(
          list(row),
          { mode: number, result: flag(at + '/leaf === ' + rate, ticket) },
          initial(placed(null), { mode: 1 }),
          [off, on, replace(placed({}))],
        );
      }
      case 'D': {
        const header = item({ rate: alternate ? text : number });
        const rack = array(base, {
          prefixItems: [...rows.map(() => base), header],
          ...options(trimmed, empty),
        });
        return make(
          rack,
          {
            result: flag(probe, ticket),
            after: flag('/rack/' + (index + 1) + '/rate === ' + rate),
          },
          initial(placed({ rate: String(rate) })),
          [put(sentinel), remove],
        );
      }
      case 'M': {
        const pivot = index + 1;
        const row = item({
          local: flag('../rate === ' + rate, rate),
          remote: flag('/rack/' + pivot + '/rate === ' + rate, ticket),
        });
        const rack = [...rows, sentinel, { rate }, { rate: rate + 2 }];
        const position = alternate ? pivot + 1 : pivot - 1;
        return make(
          array(row, options(trimmed, empty)),
          { result: flag('/rack/' + pivot + '/rate === ' + rate, ticket) },
          initial(rack),
          [
            { remove: ['rack', position] },
            { insert: ['rack', position, sentinel] },
          ],
        );
      }
      case 'O': {
        const exposed = { rate, [column]: { key: rate } };
        const row = item(
          alternate ? { [column]: guard(permit, object({ key: number })) } : {},
        );
        const check = at + '/' + column + '/key === ' + rate;
        return make(
          list(row),
          { mode: number, result: flag(check, ticket) },
          initial(placed(exposed), { mode: 0 }),
          [on, off, put(sentinel), remove],
        );
      }
      case 'E': {
        const row = item({
          rate: guard(permit, {
            ...number,
            default: alternate ? rate + 1 : rate,
          }),
        });
        const additions = conditional(value + ' === ' + rate, {
          marker: { ...number, default: ticket },
        });
        return make(
          list(row),
          { mode: number, result: flag(at + '/marker === ' + ticket, ticket) },
          initial(rows, { mode: 1 }),
          [put(boxed ? { rate: 'bad' } : {}), off, on],
          additions,
        );
      }
      case 'T': {
        const test = '(/rack).length > ' + index;
        const row = item(
          { mirror: flag(test + ' && ../rate === ' + rate, ticket) },
          { type: ['object', 'null'] },
        );
        const tail = pickTail(edge, boxed);
        return make(
          array(row, options(alternate, empty)),
          { result: flag(test, ticket), absent: flag(at + ' === undefined') },
          initial(placed(tail)),
          [{ push: ['rack', { rate }] }, { pop: ['rack'] }, put({ rate })],
        );
      }
      case 'W': {
        const row = item({
          rate: derive('/origin + ' + (alternate ? 2 : 1)),
          subtotal: derive('../rate + 1'),
        });
        const rack = guard(permit, list(row));
        return make(
          rack,
          {
            origin: number,
            mode: number,
            result: flag(at + '/subtotal === ' + (rate + 1), ticket),
          },
          initial(placed({}), { origin: rate - 1, mode: 1 }),
          [set('origin', rate + 1), off, on],
        );
      }
      case 'F': {
        if (cycle) {
          const test =
            permit +
            ' && ' +
            at +
            '/spin ' +
            (alternate ? '!==' : '===') +
            ' undefined';
          return make(
            array(base, options(trimmed, empty)),
            { mode: number, result: flag(at + '/spin === ' + ticket) },
            initial(placed({ rate }), { mode: 0 }),
            [on, put(sentinel), off],
            conditional(test, { spin: { ...number, default: ticket } }),
          );
        }
        const test = value + ' === ' + (alternate ? rate + 1 : rate);
        const first = fragment(test, {
          rack: array(object({ middle: { ...number, default: ticket } })),
        });
        const second = fragment(at + '/middle === ' + ticket, {
          rack: array(object({ last: { ...number, default: rate } })),
        });
        return make(
          list(base),
          { result: flag(at + '/last === ' + rate, ticket) },
          initial(after),
          [replace(other), replace(after)],
          { allOf: order ? [first, second] : [second, first] },
        );
      }
    }
  };
  const name = 'position-braids/' + law + '-' + rules[law] + '/' + seed;
  return [false, true].map((side) => ({
    name: name + (side ? '/right' : '/left'),
    ...build(side),
  }));
}

function pickTail(edge, boxed) {
  if (edge === 'before') return null;
  if (edge === 'at') return {};
  return boxed ? { rate: null } : { rate: 'bad' };
}

for (let seed = 1; seed <= LAST_SEED; seed++)
  for (const form of createPositionPair(seed))
    console.log(JSON.stringify(form));
