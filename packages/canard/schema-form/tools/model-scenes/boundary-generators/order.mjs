/**
 * Print the form of the origin `order`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/order.mjs`. Rows show an object first and a number after a condition turns, so
 * every row is one the number type cannot read. The model gives the values. The order in which the rows are reported is not
 * among them, and shows a row that is found by the wrong type only where a recursion has such rows.
 */
const number = { type: 'number' };
const items = (condition, of) => ({
  controls: { active: condition },
  properties: { box: { items: of } },
});

console.log(
  JSON.stringify({
    name: 'order/misfits',
    schema: {
      type: 'object',
      properties: { on: number },
      allOf: [
        items('/on === 0', {
          properties: { a: number },
          allOf: [
            { controls: { active: './a === 1' }, properties: { b: number } },
          ],
        }),
        items('/on === 1', number),
      ],
    },
    initial: {},
    steps: [
      { set: ['on', 0] },
      { merge: { box: [{}, {}] } },
      { set: ['on', 1] },
    ],
  }),
);
