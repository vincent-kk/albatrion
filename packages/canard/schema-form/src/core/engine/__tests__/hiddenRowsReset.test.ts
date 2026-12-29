import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { loadAfterReset } from './fixtures/loadAfterReset';

const NUMBER = { type: 'number' };
const ROW = { type: 'object', properties: { a: NUMBER, b: { ...NUMBER, default: 9 } } };

/** What `p` is while `on` is 1, what it is loaded with, and an edit of a field in it. */
const CONTAINERS: Record<string, [object, unknown, string, unknown]> = {
  list: [{ type: 'array', items: NUMBER }, [1, 2], '/p/0', 4],
  'rows of objects': [{ type: 'array', items: ROW }, [{ a: 1, z: 5 }, {}], '/p/0/b', 4],
  tuple: [{ type: 'array', prefixItems: [NUMBER] }, [1, 9], '/p/0', 4],
  object: [ROW, { a: 1, z: 5 }, '/p/b', 4],
};
/** What `p` is while `on` is 0. */
const FOLLOWERS: Record<string, object | undefined> = {
  'a leaf': { enum: [1, 2] },
  'an object': { properties: { k: NUMBER } },
  nothing: undefined,
};

const CASES = Object.keys(CONTAINERS).flatMap((container) =>
  Object.keys(FOLLOWERS).flatMap((follower) =>
    [1, 0].flatMap((start) =>
      ['', '/p'].map((scope) => ({ container, follower, start, scope: scope || 'the form' })),
    ),
  ),
);

/** No tool of the model asks a reset, so a fresh form with the data of the reset judges it, also after the list came back. */
it.each(CASES)(
  'resets $scope as a load does while $follower hides the $container that was loaded with on = $start',
  ({ container, follower, start, scope }) => {
    const [shape, held, place, edited] = CONTAINERS[container];
    const next = FOLLOWERS[follower];
    const piece = (on: number, p: object) => ({
      controls: { active: `./on === ${on}` },
      properties: { p },
    });
    const open = (defaultValue: unknown) =>
      nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: { on: NUMBER },
          allOf: [piece(1, shape), ...(next ? [piece(0, next)] : [])],
        } as AuthoredSchema,
        defaultValue: structuredClone(defaultValue) as never,
      }) as FieldNode;
    const turn = (root: FieldNode, on: number) => {
      root.find('/on')!.setValue(on as never);
      return root.outputValue;
    };
    const readTurns = (root: FieldNode) => [root.outputValue, ...[1, 0, 1].map((on) => turn(root, on))];

    const data = { on: start, p: held };
    const root = open(data);
    turn(root, 1);
    // A name no declaration offered loses its value to the field that appears, so there may be nothing to edit.
    root.find(place)?.setValue(edited as never);
    turn(root, 0);
    const isForm = scope === 'the form';
    const node = isForm ? root : root.find(scope);
    if (!node) return expect(next).toBeUndefined();
    const load = isForm ? data : loadAfterReset(root.outputValue, data, ['p']).value;
    node.resetSubtree();
    expect(readTurns(root)).toEqual(readTurns(open(load)));
  },
);
