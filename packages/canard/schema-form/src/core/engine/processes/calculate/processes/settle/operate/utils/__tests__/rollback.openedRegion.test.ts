import { expect, it } from 'vitest';

import { expandPropertyRegion } from '../../../utils/instances/expandPropertyRegion';
import { rollback } from '../../../utils/journal/rollback';
import { operate } from '../operate';
import { beginOperation } from '../writes/beginOperation';
import { compileForm, createEngineState } from './fixtures/createEngineState';

/** The columns that say what lies below an address. */
const CONTENTS = ['contentTemplate', 'contentLocal', 'contentMap'] as const;
/** The columns that say what the address itself is. */
const ADDRESS = [
  'template',
  'local',
  'instanceMap',
  'rank',
  'selectionAt',
] as const;

it('opens the fields below a recursive property without moving the property, and closes them when the operation is undone', () => {
  const engineState = createEngineState(
    compileForm({
      type: 'object',
      properties: { value: { type: 'number' }, next: { $ref: '#/$defs/N' } },
      $defs: {
        N: {
          type: ['object', 'null'],
          properties: {
            value: { type: 'number' },
            next: { $ref: '#/$defs/N' },
          },
        },
      },
    }),
  );
  operate(
    engineState,
    { context: {}, initialData: undefined },
    { kind: 'load', scope: 'mount', value: { value: 1, next: null } },
  );
  const state = engineState.state!;
  const id = state.graph.propertyRegions!.keys().next().value!;
  const read = (names: readonly (keyof typeof state)[]) =>
    names.map((name) => (state[name] as unknown[])[id]);
  const address = read(ADDRESS);
  const contents = read(CONTENTS);
  const readers = [...(state.extReaders[id] ?? [])];

  beginOperation(state);
  expect(expandPropertyRegion(state, id)).toBe(true);
  expect(read(ADDRESS)).toEqual(address);
  read(CONTENTS).forEach((value, index) =>
    expect(value, CONTENTS[index]).not.toBe(contents[index]),
  );
  expect(state.contentMap[id][0]).toBe(id);

  rollback(state, state.kind.length);
  expect(read(CONTENTS)).toEqual(contents);
  expect(read(ADDRESS)).toEqual(address);
  expect([...(state.extReaders[id] ?? [])]).toEqual(readers);
});
