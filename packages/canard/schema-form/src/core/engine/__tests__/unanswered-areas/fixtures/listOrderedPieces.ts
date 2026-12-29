import type { Form } from './playForm';

type Schema = Record<string, unknown>;

const number = { type: 'number' };
const when = (active: string, schema: Schema): Schema => ({
  ...schema,
  controls: { active },
});
/** A definition that gives `y` a default of its own and holds itself. */
const define = (name: string, value: number): Schema => ({
  type: 'object',
  properties: {
    g: number,
    y: { ...number, default: value },
    n: when('../g === 1', { $ref: '#/$defs/' + name }),
  },
});
/** How a piece brings its definition. */
const WAYS: Record<string, (piece: Schema) => Schema> = {
  always: (piece) => piece,
  alternative: (piece) => ({ anyOf: [piece] }),
  closed: (piece) => when('./b === 1', piece),
};
const LENGTH = 4;

/**
 * List every order in which four pieces bring two definitions to the rows of a list, each piece always, as an alternative
 * nothing chooses or under a condition that begins closed. Which piece comes last decides a default on every level of the
 * recursion. The first piece brings the first definition, since the other half only exchanges the two.
 * @returns The forms, with inputs that open and close the conditions.
 */
export function listOrderedPieces(): Form[] {
  const kinds = Object.keys(WAYS).flatMap((way) =>
    ['D', 'E'].map((name) => ({ way, name })),
  );
  let orders: (typeof kinds)[] = [[]];
  for (let at = 0; at < LENGTH; at++)
    orders = orders.flatMap((order) => kinds.map((kind) => [...order, kind]));
  return orders
    .filter(([first]) => first!.name === 'D')
    .map((order) => {
      const p = [{ g: 1, n: { g: 1, n: { g: 0 } } }];
      return {
        name: order.map(({ way, name }) => name + ' ' + way).join(', '),
        schema: {
          type: 'object',
          properties: { b: number },
          allOf: order.map(({ way, name }) =>
            WAYS[way]!({
              properties: {
                p: { type: 'array', items: { $ref: '#/$defs/' + name } },
              },
            }),
          ),
          $defs: { D: define('D', 11), E: define('E', 51) },
        },
        initial: { b: 0 },
        steps: [
          { merge: { p } },
          { overwrite: { b: 1, p } },
          { overwrite: { b: 0, p } },
        ],
      } as unknown as Form;
    });
}
