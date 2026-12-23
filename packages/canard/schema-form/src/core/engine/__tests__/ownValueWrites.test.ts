import { describe, expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import type { FieldNode } from '@/schema-form/core/surface';
import { SetValueOption } from '@/schema-form/core/surface';

import { nodeFromJSONSchema } from '../../../__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import type { Raw } from './wave-reference/algebra';
import { MODEL_HOST } from './wave-reference/fixtures/modelHost';
import { type FormInput, createWaveForm } from './wave-reference/waveForm';

const TEXT = { type: 'string' };
const NUMBER = { type: 'number' };
const RECORD = { type: 'object', properties: { a: TEXT, n: NUMBER } };
const FIELDS = {
  s: TEXT,
  o: RECORD,
  l: { type: 'array', items: TEXT },
  lo: { type: 'array', items: RECORD },
  p: { type: 'object', properties: { q: RECORD } },
};
const FORMS = {
  'a plain form': { type: 'object', properties: FIELDS },
  'a form with a condition': {
    type: 'object',
    properties: {
      ...FIELDS,
      on: NUMBER,
      g: { type: 'number', controls: { active: '../on === 1' } },
    },
  },
} as Record<string, AuthoredSchema>;
/** From no value anywhere to empty values, empty values below values, and undeclared keys. */
const INITIALS = [
  {},
  { s: '', o: {}, l: [], lo: [], p: {} },
  { s: 'x', o: { a: '' }, l: [''], lo: [{}], p: { q: {} } },
  {
    s: 'x',
    o: { a: '', n: 1 },
    l: ['', 'b'],
    lo: [{ a: '' }, { a: 'k' }],
    p: { q: { a: '' } },
  },
  { o: { a: '', extra: 1 }, lo: [undefined] },
];
type Path = (string | number)[];
/** Writes to one field, each given with every value it may be equal to only in the output. */
const WRITES: [Path, unknown[]][] = [
  [['s'], ['', undefined]],
  [['o'], [{}, undefined, { a: '' }, { n: 1 }]],
  [
    ['o', 'a'],
    ['', undefined],
  ],
  [['o', 'n'], [undefined]],
  [['l'], [[], undefined, ['']]],
  [
    ['l', 0],
    ['', undefined],
  ],
  [['lo'], [[], undefined, [{}], [{ a: '' }]]],
  [
    ['lo', 0],
    [{}, undefined, { a: '' }],
  ],
  [['p'], [{}, undefined, { q: {} }]],
  [['p', 'q'], [{}]],
];
const PATCHES = [
  {},
  { o: {} },
  { o: { a: undefined } },
  { o: { a: '' } },
  { o: { n: undefined } },
  { o: undefined },
  { p: {} },
  { p: { q: {} } },
  { p: { q: undefined } },
  { s: undefined },
  { s: '' },
  { l: [] },
  { l: undefined },
  { lo: [] },
];
const WATCHED: Path[] = [
  ['s'],
  ['o'],
  ['o', 'a'],
  ['o', 'n'],
  ['l'],
  ['lo'],
  ['p'],
  ['p', 'q'],
];

/** State a write of one field as the model's input: it replaces containers through the whole form or the array. */
function toModelInput(initial: object, path: Path, value: unknown): FormInput {
  const [name, last] = [path[0]!, path[path.length - 1]!];
  const isScalar =
    name === 's' ||
    last === 'a' ||
    last === 'n' ||
    (name === 'l' && path.length === 2);
  if (isScalar) return { type: 'set', path, value: value as Raw };
  if (Array.isArray(value))
    return {
      type: 'array',
      path,
      edit: { type: 'replace', items: value as Raw[] },
    };
  const document: any = structuredClone(initial);
  let owner = document;
  for (const step of path.slice(0, -1)) owner = owner[step] ??= {};
  owner[last] = value;
  return { type: 'overwrite', value: document };
}

/** Read own and published values; a container's reading shows `{}` or `[]` for no value, so its source decides. */
function readEngine(root: FieldNode) {
  return WATCHED.map((path) => {
    const node = root.find('/' + path.join('/'))!;
    const isContainer = node.type === 'object' || node.type === 'array';
    const hasValue =
      !isContainer ||
      node.source !== undefined ||
      Object.keys(node.value as object).length > 0;
    const published = path.reduce<any>(
      (value, step) => value?.[step],
      root.outputValue,
    );
    return [path.join('/'), hasValue ? node.value : undefined, published];
  });
}

/** Run one input on a fresh form of each side. */
function compare(
  schema: AuthoredSchema,
  initial: object,
  apply: (root: FieldNode) => void,
  input: FormInput,
): void {
  const reference = createWaveForm(
    schema as Raw,
    structuredClone(initial) as Raw,
    MODEL_HOST,
    64,
  );
  reference.submit(input);
  const root = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: structuredClone(initial) as never,
    validator: createTestValidator(),
  }) as FieldNode;
  apply(root);
  const label = JSON.stringify({ initial, input });
  expect(readEngine(root), label).toStrictEqual(
    WATCHED.map((path) => [
      path.join('/'),
      ...(({ own, published }) => [own, published])(reference.read(path)),
    ]),
  );
  expect(root.outputValue, label).toStrictEqual(reference.output());
}

describe.each(Object.entries(FORMS))(
  'a write compared with the own value in %s',
  (_, schema) => {
    it.each(WRITES)('leaves %j as the model does', (path, values) => {
      for (const initial of INITIALS)
        for (const value of values) {
          // An item that does not exist has no node to write to.
          if (
            typeof path[1] === 'number' &&
            !(initial as any)[path[0]!]?.length
          )
            continue;
          compare(
            schema,
            initial,
            (root) => root.find('/' + path.join('/'))!.setValue(value as never),
            toModelInput(initial, path, value),
          );
        }
    });

    it.each([
      ['merge', SetValueOption.Merge],
      ['overwrite', SetValueOption.Overwrite],
    ] as const)(
      'leaves the form as the model does after a %s',
      (type, option) => {
        for (const initial of INITIALS)
          for (const patch of PATCHES)
            compare(
              schema,
              initial,
              (root) => root.setValue(patch as never, option),
              { type, value: patch as Record<string, Raw> },
            );
      },
    );
  },
);

describe('a dropped write', () => {
  const mount = (defaultValue: object) =>
    nodeFromJSONSchema({
      jsonSchema: FORMS['a plain form']!,
      defaultValue: defaultValue as never,
    }) as FieldNode;
  const countEvents = (root: FieldNode, write: () => void) => {
    let events = 0;
    root.subscribe(() => events++);
    write();
    return events;
  };

  it('delivers nothing when the value is the own one, also where the output leaves it out', () => {
    const root = mount({ s: '', o: { a: '' }, l: [''] });
    expect(
      countEvents(root, () => {
        root.find('/s')!.setValue('' as never);
        root.find('/o')!.setValue({ a: '' } as never);
        root.find('/l')!.setValue([''] as never);
        root.setValue({ s: '', o: { a: '' }, l: [''] } as never);
      }),
    ).toBe(0);
  });

  it('is none when the target holds a value of another type', () => {
    const root = mount({ s: 'x', o: { n: 'text' } });
    const field = root.find('/o/n')!;
    expect([field.value, field.source, field.isMisfit]).toStrictEqual([
      undefined,
      'text',
      true,
    ]);
    field.setValue(undefined as never);
    expect([field.value, field.source, field.isMisfit]).toStrictEqual([
      undefined,
      undefined,
      false,
    ]);
  });
});
