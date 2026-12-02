import { expect, it } from 'vitest';

import {
  type AuthoredSchema,
  blueprint,
  mergeEffectiveSchema,
} from '../engine';
import { buildFieldNodeTree, mountFieldNode } from '../surface';

const forms = [
  {
    name: 'undefined title',
    schema: { type: 'string', title: 'Base', allOf: [{ title: undefined }] },
  },
  {
    name: 'replacement presentation',
    schema: {
      type: 'string',
      presentation: { inputType: 'a' },
      allOf: [{ presentation: { FieldInputProps: { x: 1 } } }],
    },
  },
  {
    name: 'shallow options',
    schema: {
      type: 'string',
      options: { trim: true, deep: { p: 1 } },
      allOf: [{ options: { trim: undefined, deep: { q: 2 } } }],
    },
  },
] satisfies { name: string; schema: AuthoredSchema }[];

it.each(forms)(
  'uses the same non-type merge for $name in both modes',
  ({ schema }) => {
    const { root } = blueprint(schema);
    const staticSchema = mergeEffectiveSchema(root, [], {
      mode: 'static',
    }).schema;
    const solvedSchema = mergeEffectiveSchema(
      root,
      [],
      {},
      undefined,
      root.declarations,
    ).schema;
    const hints = (value: typeof staticSchema) =>
      Object.fromEntries(
        Object.entries(value).filter(
          ([key]) => key !== 'type' && key !== 'nullable',
        ),
      );
    expect(hints(staticSchema)).toStrictEqual(hints(solvedSchema));
  },
);

it.each(forms)(
  'publishes the same schema for $name before and after mount',
  ({ schema }) => {
    const root = buildFieldNodeTree({ jsonSchema: schema });
    const before = root.jsonSchema;
    mountFieldNode(root, 'value');
    expect(before).toStrictEqual(root.jsonSchema);
  },
);

it('merges one declaration to the same static and solved schema', () => {
  const { root } = blueprint({
    type: 'string',
    title: 't',
    readOnly: false,
    required: ['a', 'a'],
    presentation: {},
    controls: { visible: true },
  });
  const staticSchema = mergeEffectiveSchema(root, [], { mode: 'static' });
  const solvedSchema = mergeEffectiveSchema(
    root,
    [],
    { mode: 'runtime' },
    undefined,
    root.declarations,
  );
  expect(staticSchema).toStrictEqual(solvedSchema);
});
