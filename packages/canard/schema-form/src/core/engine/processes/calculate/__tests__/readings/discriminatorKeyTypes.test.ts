import { expect, it, vi } from 'vitest';

import { buildFieldNodeTree, mountFieldNode } from '../../../../../surface';
import { play } from '../../../../__tests__/step-reference/play';

vi.mock('../../../../__tests__/step-reference/step', async (importOriginal) => {
  const { compareStep } = await import('./reference/compareStep');
  const original =
    await importOriginal<
      typeof import('../../../../__tests__/step-reference/step')
    >();
  return { step: compareStep(original.step) };
});

it('reads the types of a branch-only discriminator key from the selected branch alone, as the reference does', () => {
  play(
    {
      type: 'object',
      controls: { discriminator: 'kind' },
      oneOf: [
        {
          properties: {
            kind: { type: 'string', const: 'a' },
            a: { type: 'string', default: 'A' },
          },
        },
        {
          properties: {
            kind: { type: 'string', const: 'b' },
            b: { type: 'string', default: 'B' },
          },
        },
      ],
    },
    { kind: 'a' },
    { path: '/kind', value: 'b' },
    { path: '/kind', value: '?' },
    { path: '/kind', value: 'a' },
  );
});

it('keeps the authored string row while unmatched values change kind', () => {
  const schema = {
    type: 'object',
    controls: { discriminator: 'kind' },
    oneOf: [
      { properties: { kind: { const: 'a' } } },
      { properties: { kind: { const: 'b' } } },
    ],
  } as const;
  const input = { kind: 'a' };
  const root = buildFieldNodeTree({ jsonSchema: schema });
  mountFieldNode(root, input);
  const key = root.find('/kind');
  if (!key) throw new Error('Expected the discriminator key');
  for (const value of ['?', 5, 'b']) {
    key.setValue(value);
    expect(root.find('/kind')).toBe(key);
    expect(key.type).toBe('string');
  }
  const reference = play(
    schema,
    input,
    { path: '/kind', value: '?' },
    { path: '/kind', value: 5 },
    { path: '/kind', value: 'b' },
  );
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
});

it('combines the authored kinds of a discriminator shared by independent scopes', () => {
  const schema = {
    type: 'object',
    properties: { text: { type: 'boolean' }, numeric: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './text' },
        properties: {
          filter: {
            type: 'object',
            controls: { discriminator: 'kind' },
            oneOf: [{ properties: { kind: { const: 'a' } } }],
          },
        },
      },
      {
        controls: { active: './numeric' },
        properties: {
          filter: {
            type: 'object',
            controls: { discriminator: 'kind' },
            oneOf: [{ properties: { kind: { const: 1 } } }],
          },
        },
      },
    ],
  } as const;
  const input = { text: true, numeric: true, filter: { kind: '?' } };
  const root = buildFieldNodeTree({ jsonSchema: schema });
  mountFieldNode(root, input);
  const key = root.find('/filter/kind');
  if (!key) throw new Error('Expected the shared discriminator key');
  expect(key.type).toBe('union');
  key.setValue(false);
  expect(root.find('/filter/kind')).toBe(key);
  const reference = play(schema, input, { path: '/filter/kind', value: false });
  expect(reference.readings.get('/filter/kind')?.nodeType).toBe('union');
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
});
