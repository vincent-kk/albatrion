import { expect, it } from 'vitest';

import type { BlueprintSchema } from '../../../structures/blueprint';
import { createUnionBranchActivity } from '../utils/route/createUnionBranchActivity';
import { createRoutingTree } from './fixtures/createRoutingTree';

const number = { type: 'number' };
/** Open an object whose second branch holds `piece`, and tell its names and whether a fragment counts as active. */
const readActive = (piece: object, schemaPath: string, value: object) => {
  const root = createRoutingTree({
    jsonSchema: {
      type: 'object',
      properties: {
        a: number,
        p: {
          type: ['object', 'null'],
          anyOf: [
            { type: 'object', properties: { x: number } },
            { properties: { z: number, kind: number }, ...piece },
          ],
        },
      },
    } as BlueprintSchema,
    defaultValue: value,
  });
  const host = root.__childrenByName__!.p!;
  const fragment = root.runtime.blueprint.fragments.find(
    (each) => each.schemaPath === '#/properties/p/anyOf/1' + schemaPath,
  )!;
  return {
    names: Object.keys(host.__childrenByName__ ?? {}),
    isActive: createUnionBranchActivity(root)(fragment, host),
  };
};

/** A child is there because the piece that would bar its branch is not chosen, so it is no evidence for that piece. */
it('takes no child for evidence of a piece whose condition does not hold', () => {
  const piece = {
    allOf: [{ controls: { active: '../a === 1' }, type: 'null' }],
  };
  const read = (a: number) => readActive(piece, '/allOf/0', { a, p: { x: 1 } });
  expect(read(0)).toEqual({ names: ['x', 'z', 'kind'], isActive: false });
  expect(read(1)).toEqual({ names: ['x'], isActive: true });
});

it('takes no child for evidence of a branch whose tag does not match', () => {
  const piece = {
    controls: { discriminator: 'kind' },
    oneOf: [
      {
        properties: { kind: { const: 1 } },
        allOf: [{ controls: { active: '../a === 1' }, type: 'null' }],
      },
      { type: 'object', properties: { kind: { const: 2 } } },
    ],
  };
  const read = (kind: number) =>
    readActive(piece, '/oneOf/0', { a: 0, p: { kind } });
  expect(read(2)).toEqual({ names: ['x', 'z', 'kind'], isActive: false });
});
