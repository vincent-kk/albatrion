import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
/** What a fragment states, and when it applies. */
type Piece = Readonly<Record<string, unknown>> & { readonly controls: object };
const when = (on: number, { controls, ...piece }: Piece): Piece => ({
  ...piece,
  controls: { ...controls, active: `/on === ${on}` },
});
const mount = (schema: object, defaultValue: object): FieldNode =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', ...schema } as AuthoredSchema,
    defaultValue: defaultValue as never,
  }) as FieldNode;
/** Write a fragment out, or by a reference to a definition of its own. */
const spell = (pieces: readonly Piece[], isReference: boolean) => {
  const names = pieces.map((_, index) => `D${index}`);
  return {
    pieces: isReference ? names.map((name) => ({ $ref: `#/$defs/${name}` })) : pieces,
    $defs: Object.fromEntries(names.map((name, index) => [name, pieces[index]])),
  };
};
const spellings = [
  ['written out', false],
  ['by a reference', true],
] as const;

describe.each(spellings)('the controls of a fragment %s', (_, isReference) => {
  it('run the handler of the last fragment that applies, and of the field while none does', () => {
    const write = (value: number) => ({ controls: { inject: () => ({ '/out': value }) } });
    const { pieces, $defs } = spell([when(1, write(1)), when(2, write(2))], isReference);
    const root = mount(
      {
        properties: { on: number, out: number, p: { ...number, ...write(0), allOf: pieces } },
        $defs,
      },
      { on: 0, p: 1 },
    );
    const read = (on: number, p: number) => {
      root.setValue({ on, p }, SetValueOption.Merge);
      return root.find('/out')!.value;
    };
    expect(root.find('/out')!.value).toBe(0);
    expect([read(1, 2), read(2, 3), read(0, 4)]).toEqual([1, 2, 0]);
  });
});
