import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { captureBranchlessNodeTree } from '@/schema-form/core/__tests__/fixtures/captureBranchlessNodeTree';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { ValidationMode } from '@/schema-form/core/engine/foundations/types/state';

import type { mergeEffectiveSchema } from '../utils/merge/mergeEffectiveSchema';
import { mergePresentation } from '../utils/merge/mergePresentation';
import type { mergeSchemaContributions } from '../utils/merge/mergeSchemaContributions';

vi.mock('../utils/merge/mergePresentation', { spy: true });

const counts = vi.hoisted(() => ({
  runtime: 0,
  static: 0,
  fallback: false,
  memo: new WeakMap(),
}));
vi.mock('../utils/merge/mergeSchemaContributions', async (original) => {
  const actual = await original<{
    mergeSchemaContributions: typeof mergeSchemaContributions;
  }>();
  return {
    mergeSchemaContributions: (
      ...args: Parameters<typeof mergeSchemaContributions>
    ) => {
      counts[args[2].mode === 'static' ? 'static' : 'runtime']++;
      return actual.mergeSchemaContributions(...args);
    },
  };
});
vi.mock('../utils/merge/mergeEffectiveSchema', async (original) => {
  const actual = await original<{
    mergeEffectiveSchema: typeof mergeEffectiveSchema;
  }>();
  return {
    mergeEffectiveSchema: (
      ...args: Parameters<typeof mergeEffectiveSchema>
    ) => {
      if (counts.fallback && args[2]?.mode !== 'static') args[3] = counts.memo;
      return actual.mergeEffectiveSchema(...args);
    },
  };
});
beforeEach(() => {
  counts.runtime = 0;
  counts.static = 0;
  counts.fallback = false;
  counts.memo = new WeakMap();
});
afterEach(() => {
  counts.fallback = false;
});

// filid:contract schema-merge-mount
it('takes no hints of a branch with a literal gate, which is no condition', () => {
  const field = nodeFromJSONSchema({
    jsonSchema: {
      type: 'number',
      presentation: { inputType: 'count' },
      oneOf: [{
        type: 'number',
        controls: { active: true },
        title: 'Open',
        presentation: { required: true },
      }],
    } as AuthoredSchema,
  });
  const { title, presentation } = field.jsonSchema as Record<string, unknown>;
  expect(title).toBeUndefined();
  expect(presentation).toEqual({ inputType: 'count' });
});

it.each([{}, { controls: { active: true } }])('keeps hints of an `allOf` piece without a condition: %j', (literal) => {
  vi.mocked(mergePresentation).mockClear();
  const field = nodeFromJSONSchema({
    jsonSchema: {
      type: 'number',
      presentation: { inputType: 'count' },
      allOf: [{
        type: 'number',
        ...literal,
        title: 'Selected',
        presentation: { required: true },
      }],
    } as AuthoredSchema,
  });
  const schema = field.jsonSchema;
  expect(schema).toMatchObject({
    title: 'Selected',
    presentation: { inputType: 'count', required: true },
  });
  const merges = vi.mocked(mergePresentation).mock.calls.length;
  field.setValue(2);
  expect(field.jsonSchema).toBe(schema);
  expect(mergePresentation).toHaveBeenCalledTimes(merges);
});

it('skips presentation merging for title-only pieces and reuses a combined selection', () => {
  vi.mocked(mergePresentation).mockClear();
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        mode: { type: 'number' },
        field: { type: 'string', presentation: { inputType: 'base' } },
      },
      allOf: [
        { controls: { active: '/mode === 1' }, properties: { field: { title: 'one' } } },
        { controls: { active: '/mode === 2' }, properties: { field: { presentation: { required: true } } } },
      ],
    } as AuthoredSchema,
    defaultValue: { mode: 1, field: 'x' } as never,
  });
  const mode = root.find('/mode')!;
  const field = root.find('/field')!;
  expect(field.jsonSchema).toHaveProperty('title', 'one');
  expect(mergePresentation).not.toHaveBeenCalled();
  mode.setValue(2);
  expect(field.jsonSchema).toHaveProperty('presentation', { inputType: 'base', required: true });
  expect(mergePresentation).toHaveBeenCalledOnce();
  field.setValue('edited');
  mode.setValue(1);
  mode.setValue(2);
  expect(mergePresentation).toHaveBeenCalledOnce();
});

it('removes runtime remerges per cold mount while retaining every static check', () => {
  const schema = {
    type: 'object',
    properties: {
      text: { type: 'string', default: 'a' },
      number: { type: 'number', default: 2 },
      flag: { type: 'boolean', default: true },
    },
  } as const;
  counts.fallback = true;
  const oracle = nodeFromJSONSchema<AuthoredSchema>({
    jsonSchema: schema,
    validationMode: ValidationMode.None,
  });
  const before = { runtime: counts.runtime, static: counts.static };
  counts.fallback = false;
  counts.runtime = 0;
  counts.static = 0;
  const root = nodeFromJSONSchema<AuthoredSchema>({
    jsonSchema: structuredClone(schema),
    validationMode: ValidationMode.None,
  });
  console.log(
    'SCHEMA_MERGE_COUNTS',
    JSON.stringify({
      before,
      after: { runtime: counts.runtime, static: counts.static },
    }),
  );
  expect(before).toEqual({ runtime: 4, static: 4 });
  expect(counts.static).toBe(before.static);
  expect(captureBranchlessNodeTree(root)).toEqual(
    captureBranchlessNodeTree(oracle),
  );
  expect(counts.runtime).toBe(0);
});

// filid:contract schema-merge-mount
it('preserves node values, schemas, revisions, warning and event order through later writes', async () => {
  const schema = {
    type: 'object',
    properties: {
      text: { type: 'string', default: ' a ', options: { trim: true } },
      branch: {
        type: 'object',
        properties: { number: { type: 'number', default: 2 } },
      },
      list: {
        type: 'array',
        items: { type: 'string' },
        default: ['first', 'second'],
      },
    },
  } as const;
  counts.fallback = true;
  const oracle = nodeFromJSONSchema<AuthoredSchema>({
    jsonSchema: schema,
    validationMode: ValidationMode.None,
  });
  counts.fallback = false;
  const root = nodeFromJSONSchema<AuthoredSchema>({
    jsonSchema: structuredClone(schema),
    validationMode: ValidationMode.None,
  });
  await new Promise((resolve) => setImmediate(resolve));
  const events: unknown[][] = [[], []];
  const releases = [oracle, root].map((node, index) =>
    node.subscribe((event) => {
      events[index].push({ type: event.type, payload: event.payload });
    }),
  );
  for (const [path, value] of [
    ['/text', ' changed '],
    ['/branch/number', 4],
    ['/list/0', 'next'],
  ] as const) {
    counts.fallback = true;
    oracle.find(path)!.setValue(value);
    counts.fallback = false;
    root.find(path)!.setValue(value);
    await new Promise((resolve) => setImmediate(resolve));
    expect(captureBranchlessNodeTree(root)).toEqual(
      captureBranchlessNodeTree(oracle),
    );
    expect(root.revision()).toEqual(oracle.revision());
    expect(events[1]).toEqual(events[0]);
    expect(root.value).toBe(root.value);
    expect(root.jsonSchema).toBe(root.jsonSchema);
  }
  expect(events[0].length).toBeGreaterThan(0);
  const invalid = { text: 7, branch: { number: 'wrong' }, list: [2, true] };
  counts.fallback = true;
  oracle.setValue(invalid);
  counts.fallback = false;
  root.setValue(invalid);
  await new Promise((resolve) => setImmediate(resolve));
  expect(captureBranchlessNodeTree(root)).toEqual(
    captureBranchlessNodeTree(oracle),
  );
  expect(Reflect.get(root, 'runtime').misfitRecords).toEqual(
    Reflect.get(oracle, 'runtime').misfitRecords,
  );
  expect(Reflect.get(root, 'runtime').misfitRecords.length).toBeGreaterThan(0);
  expect(events[1]).toEqual(events[0]);
  for (const release of releases) release();
});
