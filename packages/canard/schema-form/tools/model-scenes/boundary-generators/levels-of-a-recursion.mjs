/**
 * Print the forms of `levels-of-a-recursion` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/levels-of-a-recursion.mjs`. Nothing is drawn.
 *
 * `P` brings the field `x` by three pieces, two of them one definition, and one declaration gives the next `P`. Every condition is
 * absolute, so the same piece decides at every level. The names list the pieces in order (`L` is written in place), which one gives
 * the next level, which ones have a condition, which definition the other one refers to as well, and where the recursion begins. A
 * piece tells itself by its default value, or by what its handler adds when the field of the third level is written.
 */
const NUMBER = { type: 'number' };
const PIECES = ['E', 'F', 'L'];
const DEFAULTS = { E: 1, F: 2, L: 3 };
const ON = { controls: { active: '/a === 1' } };
const refer = (name) => ({ $ref: `#/$defs/${name}` });
const NEXT = { next: refer('P') };

/** Three pieces of which exactly two are the same. */
const ORDERS = PIECES.flatMap((first) =>
  PIECES.flatMap((second) => PIECES.map((third) => [first, second, third])),
).filter((order) => new Set(order).size === 2);

const nest = (levels, declare) =>
  levels ? { ...declare(levels), next: nest(levels - 1, declare) } : null;

for (const order of ORDERS)
  for (const holder of ['E', 'F', 'P'])
    for (const gated of [['E'], ['F'], ['E', 'F']])
      for (const inner of ['none', 'E', 'F'])
        for (const start of ['field', 'root'])
          for (const told of ['default', 'handler']) {
            if ([holder, ...gated].some((name) => name !== 'P' && !order.includes(name))) continue;
            // One that the pieces do not name needs the reference to count, and the longer names ask one thing at a time.
            if (inner !== 'none' && (order.includes('L') || start === 'root' || told === 'handler')) continue;
            const isDefault = told === 'default';
            const declare = (name) => ({
              x: { ...NUMBER, ...(isDefault && { default: DEFAULTS[name] }) },
            });
            const define = (name) => ({
              properties: { ...declare(name), ...(holder === name && NEXT) },
              ...(gated.includes(name) && ON),
              ...(inner !== 'none' && inner !== name && { allOf: [refer(inner)] }),
            });
            const P = {
              ...(holder === 'P' && { properties: NEXT }),
              allOf: order.map((name) => (name === 'L' ? { properties: declare('L') } : refer(name))),
            };
            const pointers = {
              E: '#/$defs/E/properties/x',
              F: '#/$defs/F/properties/x',
              L: `#/$defs/P/allOf/${order.indexOf('L')}/properties/x`,
            };
            const values = nest(4, (level) => (isDefault ? {} : { x: level }));
            const path = [...(start === 'field' ? ['p'] : []), 'next', 'next', 'x'];
            const turns = [{ set: ['a', 0] }, { set: ['a', 1] }];
            console.log(
              JSON.stringify({
                name: `levels-of-a-recursion/${order.join('')}/next by ${holder}/if ${gated.join(' and ')}/inside ${inner}/${start}/${told}`,
                schema: {
                  type: 'object',
                  properties: { a: NUMBER, sink: NUMBER, ...(start === 'field' && { p: refer('P') }) },
                  ...(start === 'root' && { allOf: [refer('P')] }),
                  $defs: { E: define('E'), F: define('F'), P },
                },
                initial: start === 'field' ? { a: 1, sink: 0, p: values } : { a: 1, sink: 0, ...values },
                ...(!isDefault && {
                  inject: Object.fromEntries(
                    [...new Set(order)].map((name) => [
                      pointers[name],
                      [{ write: { '/sink': { add: 10 ** (DEFAULTS[name] - 1) } } }],
                    ]),
                  ),
                }),
                // A condition around the next level ends the levels, and nothing brings their values back.
                steps: isDefault ? (gated.includes(holder) ? turns.slice(0, 1) : turns) : [{ set: [path, 8] }],
              }),
            );
          }
