import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import { ValidationMode } from '../../../types/state';

/*
 * A container whose selected declarations add `required` keeps the mark on every later operation:
 * after each step every field equals a fresh mount of the root value.
 */

const validator = createTestValidator();

type Root = ReturnType<typeof nodeFromJSONSchema>;
type Node = NonNullable<ReturnType<Root['find']>>;

/** One step of a scene: a value write at a path. */
type Step = { readonly path: string; readonly value: unknown };

const mount = (schema: object, value: unknown): Root =>
  nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: value,
    validationMode: ValidationMode.OnRequest,
    validator,
  });

/**
 * Read the observed facets of every field in the current shape, keyed by its path.
 * @param root - Mounted form whose last validation has settled
 * @returns One line per field, in preorder
 */
const observe = (root: Root): string[] => {
  const lines: string[] = [];
  const visit = (node: Node) => {
    lines.push(`${node.path} ${JSON.stringify({
      isRequired: node.isRequired,
      isActive: node.isActive,
      isVisible: node.isVisible,
      isReadOnly: node.isReadOnly,
      isDisabled: node.isDisabled,
      value: node.value ?? null,
      errors: node.errors,
    })}`);
    for (const child of node.children ?? []) visit(child);
  };
  visit(root as Node);
  return lines;
};

/**
 * Run a scene and record, after every step, the steps whose observation differs from a fresh mount.
 * @param schema - Authored schema of the scene
 * @param initial - Loaded value
 * @param steps - Writes in order
 * @returns The differing lines per step, `[]` where the step equals the fresh mount
 */
const runScene = async (
  schema: object,
  initial: unknown,
  steps: readonly Step[],
): Promise<string[][]> => {
  const root = mount(schema, initial);
  const differences: string[][] = [];
  for (const step of steps) {
    const target = root.find(step.path);
    if (!target) throw new Error(`Missing field ${step.path}`);
    target.setValue(step.value);
    await root.validate();
    const fresh = mount(schema, JSON.parse(JSON.stringify(root.value ?? null)));
    await fresh.validate();
    const live = observe(root);
    const loaded = observe(fresh);
    differences.push(live.filter((line, index) => line !== loaded[index])
      .concat(loaded.filter((line, index) => line !== live[index]).map((line) => `fresh ${line}`)));
  }
  return differences;
};

const onSwitch = { properties: { on: { const: true } }, required: ['on'] };

const boxThen = {
  type: 'object',
  properties: {
    box: {
      type: 'object',
      properties: { on: { type: 'boolean' }, s: { type: 'string' } },
      if: onSwitch,
      then: { properties: { t: { type: 'number' } }, required: ['t'] },
    },
  },
};

describe('the required mark a selected branch adds equals a fresh load after every later operation', () => {
  it('then inside a container: the switch, then the branch field', async () => {
    expect(await runScene(boxThen, { box: { on: false } }, [
      { path: '/box/on', value: true },
      { path: '/box/t', value: 1 },
      { path: '/box/t', value: 2 },
    ])).toEqual([[], [], []]);
  });

  it('then inside a container: a sibling written after the switch', async () => {
    expect(await runScene(boxThen, { box: { on: false } }, [
      { path: '/box/on', value: true },
      { path: '/box/s', value: 'x' },
    ])).toEqual([[], []]);
  });

  it('then inside a container: loaded with the switch on, then the branch field', async () => {
    expect(await runScene(boxThen, { box: { on: true } }, [
      { path: '/box/t', value: 1 },
      { path: '/box/s', value: 'x' },
    ])).toEqual([[], []]);
  });

  it('then inside a container: the branch switched off and on again', async () => {
    expect(await runScene(boxThen, { box: { on: true, t: 1 } }, [
      { path: '/box/on', value: false },
      { path: '/box/s', value: 'x' },
      { path: '/box/on', value: true },
      { path: '/box/t', value: 2 },
    ])).toEqual([[], [], [], []]);
  });

  it('then at the root', async () => {
    const schema = {
      type: 'object',
      properties: { on: { type: 'boolean' }, s: { type: 'string' } },
      if: onSwitch,
      then: { properties: { t: { type: 'number' } }, required: ['t'] },
    };
    expect(await runScene(schema, { on: false }, [
      { path: '/on', value: true },
      { path: '/t', value: 1 },
      { path: '/s', value: 'x' },
    ])).toEqual([[], [], []]);
  });

  it('else inside a container', async () => {
    const schema = {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          properties: { on: { type: 'boolean' } },
          if: onSwitch,
          then: {},
          else: { properties: { t: { type: 'number' } }, required: ['t'] },
        },
      },
    };
    expect(await runScene(schema, { box: { on: true } }, [
      { path: '/box/on', value: false },
      { path: '/box/t', value: 1 },
    ])).toEqual([[], []]);
  });

  it('the field declared in the base properties, only required in the branch', async () => {
    const schema = {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          properties: { on: { type: 'boolean' }, t: { type: 'number' } },
          if: onSwitch,
          then: { required: ['t'] },
        },
      },
    };
    expect(await runScene(schema, { box: { on: false } }, [
      { path: '/box/on', value: true },
      { path: '/box/t', value: 1 },
      { path: '/box/on', value: false },
      { path: '/box/t', value: 2 },
    ])).toEqual([[], [], [], []]);
  });

  it('nested one level deeper', async () => {
    const schema = {
      type: 'object',
      properties: {
        outer: {
          type: 'object',
          properties: { box: boxThen.properties.box },
        },
      },
    };
    expect(await runScene(schema, { outer: { box: { on: false } } }, [
      { path: '/outer/box/on', value: true },
      { path: '/outer/box/t', value: 1 },
      { path: '/outer/box/s', value: 'x' },
    ])).toEqual([[], [], []]);
  });

  it('a container whose children are declared again in the parent branch', async () => {
    const schema = {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        box: { type: 'object', properties: { a: { type: 'number' } } },
      },
      if: onSwitch,
      then: {
        properties: {
          box: { properties: { b: { type: 'number' }, a: { readOnly: true } }, required: ['b', 'a'] },
        },
      },
    };
    expect(await runScene(schema, { on: false, box: { a: 1 } }, [
      { path: '/on', value: true },
      { path: '/box/a', value: 2 },
      { path: '/box/b', value: 3 },
      { path: '/box/a', value: 4 },
    ])).toEqual([[], [], [], []]);
  });

  it('array items whose required comes from the parent branch', async () => {
    const schema = {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        list: {
          type: 'array',
          items: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' } } },
        },
      },
      if: onSwitch,
      then: { properties: { list: { items: { required: ['x'] } } } },
    };
    expect(await runScene(schema, { on: false, list: [{ y: 1 }] }, [
      { path: '/on', value: true },
      { path: '/list/0/y', value: 2 },
      { path: '/list/0/x', value: 3 },
    ])).toEqual([[], [], []]);
  });

  it('a container with a derived child beside the branch', async () => {
    const schema = {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            a: { type: 'number' },
            c: { type: 'number', controls: { derived: '../a * 2' } },
          },
          if: onSwitch,
          then: { properties: { t: { type: 'number' } }, required: ['t', 'c'] },
        },
      },
    };
    expect(await runScene(schema, { box: { on: false, a: 1 } }, [
      { path: '/box/on', value: true },
      { path: '/box/a', value: 2 },
      { path: '/box/t', value: 1 },
      { path: '/box/a', value: 3 },
    ])).toEqual([[], [], [], []]);
  });

  it('a oneOf whose alternatives differ in required', async () => {
    const schema = {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          properties: { kind: { type: 'string', enum: ['a', 'b'] } },
          oneOf: [
            { properties: { kind: { const: 'a' }, t: { type: 'number' } }, required: ['t'] },
            { properties: { kind: { const: 'b' }, u: { type: 'number' } }, required: ['u'] },
          ],
        },
      },
    };
    expect(await runScene(schema, { box: { kind: 'b' } }, [
      { path: '/box/kind', value: 'a' },
      { path: '/box/t', value: 1 },
      { path: '/box/kind', value: 'b' },
      { path: '/box/u', value: 2 },
    ])).toEqual([[], [], [], []]);
  });
});

describe('pins the engine: the required list a oneOf alternative adds to its host (open item A257)', () => {
  const host = (gated: boolean) => ({
    type: 'object',
    properties: {
      box: {
        type: 'object',
        properties: { kind: { type: 'string', enum: ['a', 'b'] } },
        oneOf: [
          { ...(gated && { controls: { active: './kind === "a"' } }), title: 'A',
            properties: { t: { type: 'number', readOnly: true } }, required: ['t'] },
          { ...(gated && { controls: { active: './kind === "b"' } }), title: 'B',
            properties: { u: { type: 'number' } }, required: ['u'] },
        ],
      },
    },
  });
  const read = (schema: object, kind: string) => {
    const root = mount(schema, { box: { kind } });
    const box = root.find('/box');
    const field = (path: string) => {
      const node = root.find(path);
      return node ? { isRequired: node.isRequired, isReadOnly: node.isReadOnly } : 'absent';
    };
    const effective = box?.jsonSchema as { required?: unknown; title?: unknown } | undefined;
    return { required: effective?.required, title: effective?.title, t: field('/box/t'), u: field('/box/u') };
  };

  it('pins the engine: an ungated alternative is not a selected declaration of its host, so neither its required nor its title reaches the host, while its property declarations reach the children', () => {
    expect(read(host(false), 'a')).toEqual({
      required: undefined, title: undefined,
      t: { isRequired: false, isReadOnly: true }, u: { isRequired: false, isReadOnly: false },
    });
  });

  it('pins the engine: a gated alternative adds its required to its host only while it is selected', () => {
    expect([read(host(true), 'a'), read(host(true), 'b')]).toEqual([
      { required: ['t'], title: 'A', t: { isRequired: true, isReadOnly: true }, u: 'absent' },
      { required: ['u'], title: 'B', t: 'absent', u: { isRequired: true, isReadOnly: false } },
    ]);
  });
});
