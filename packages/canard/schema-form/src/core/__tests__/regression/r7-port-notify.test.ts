import { describe, expect, it } from 'vitest';

import { FieldNodeState, ValidationMode } from '@/schema-form/core/engine';
import { FieldNodeEventType } from '@/schema-form/core/engine';
import { SetValueOption } from '@/schema-form/core/surface';
import type { FieldNode } from '@/schema-form/core/surface';

import { makeFieldNodeTree } from '../makeFieldNodeTree';

const requireNode = (root: FieldNode, path: string): FieldNode => {
  const node = root.find(path);
  if (!node) throw new Error(`Missing test node ${path}`);
  return node;
};

const injectionTree = () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      src: {
        type: 'string',
        controls: {
          injectTo: (value: unknown) => ({ '../tgt': `f(${value})` }),
        },
      },
      tgt: { type: 'string' },
    },
  });
  root.setValue({ src: 'x', tgt: 'custom' });
  requireNode(root, '/tgt').setValue('mine');
  return root;
};

const injectionBatch = () => {
  const root = injectionTree();
  root.batch(() => {
    requireNode(root, '/src').setValue('y');
    requireNode(root, '/src').setValue('x');
  });
  return root;
};

// filid:contract factory-single-path
describe('round7 dispatch and notification ports', () => {
  it('r7-port.mjs:478 EVENT-008 resets feedback budget for each of 30 caller writes', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
      },
    });
    root.setValue({});
    const a = requireNode(root, '/a');
    const b = requireNode(root, '/b');
    a.subscribe(() => {
      b.setValue(`derived:${a.value}`);
    });
    for (let index = 1; index <= 30; index += 1) a.setValue(`v${index}`);
    expect(root.outputValue).toEqual({ a: 'v30', b: 'derived:v30' });
    expect(root.diagnostics.status).toBe('stable');
    const { root: feedbackRoot } = makeFieldNodeTree({ type: 'string' });
    let calls = 0;
    feedbackRoot.subscribe(() => {
      if (calls < 30) feedbackRoot.setValue(`c${++calls}`);
    });
    expect(() => feedbackRoot.setValue('go')).toThrowError(
      expect.objectContaining({
        code: 'SCHEMA_FORM_ERROR.FEEDBACK_LIMIT_EXCEEDED',
      }),
    );
  });

  it('r7-port.mjs:296 X2 batch retains the first fragment’s fill', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        kind: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './kind === "a"' },
          properties: {
            x: { type: 'string', default: 'A' },
          },
        },
        {
          controls: { active: './kind === "b"' },
          properties: {
            x: { type: 'string', default: 'B' },
          },
        },
      ],
    });
    root.setValue({});
    root.batch(() => {
      requireNode(root, '/kind').setValue('a');
      requireNode(root, '/kind').setValue('b');
    });
    expect(root.outputValue).toEqual({ kind: 'b', x: 'A' });
  });

  it('r7-port.mjs:320 X3 batch replaces the manual target when the source changes', () => {
    expect(injectionBatch().outputValue).toEqual({ src: 'x', tgt: 'f(x)' });
  });

  it('r7-port.mjs:129 E4 skips validation when listener feedback restores the output', () => {
    const { root, runtime } = makeFieldNodeTree({
      type: 'object',
      properties: {
        a: { type: 'string' },
      },
    });
    root.setValue({ a: 'orig' });
    const a = requireNode(root, '/a');
    let changes = 0;
    Reflect.set(runtime, 'validationMode', ValidationMode.OnChange);
    Reflect.set(runtime, 'onChange', () => {
      changes += 1;
    });
    a.subscribe(() => {
      if (a.value === 'bad') a.setValue('orig');
    });
    const before: number = Reflect.get(runtime, 'validationStamp') ?? 0;
    a.setValue('bad');
    expect([
      changes,
      (Reflect.get(runtime, 'validationStamp') ?? 0) - before,
      root.outputValue,
    ]).toEqual([0, 0, { a: 'orig' }]);
    const batched = makeFieldNodeTree({
      type: 'object',
      properties: {
        a: { type: 'string' },
      },
    });
    batched.root.setValue({ a: 'orig' });
    let batchChanges = 0;
    Reflect.set(batched.runtime, 'validationMode', ValidationMode.OnChange);
    Reflect.set(batched.runtime, 'onChange', () => {
      batchChanges += 1;
    });
    const batchBefore: number =
      Reflect.get(batched.runtime, 'validationStamp') ?? 0;
    batched.root.batch(() => {
      requireNode(batched.root, '/a').setValue('bad');
      requireNode(batched.root, '/a').setValue('orig');
    });
    expect([
      batchChanges,
      (Reflect.get(batched.runtime, 'validationStamp') ?? 0) - batchBefore,
      batched.root.outputValue,
    ]).toEqual([0, 0, { a: 'orig' }]);
  });

  it('r7-port.mjs:163 EVENT-008 permits 30 independent writes with a store listener', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
      },
    });
    root.setValue({});
    const a = requireNode(root, '/a');
    const b = requireNode(root, '/b');
    let deliveries = 0;
    a.subscribe(() => {
      deliveries += 1;
      b.setValue(`derived:${a.value}`);
    });
    for (let index = 1; index <= 30; index += 1) a.setValue(`v${index}`);
    expect(deliveries).toBe(30);
    expect(b.value).toBe('derived:v30');
  });

  it('r7-port.mjs:87 E3 the batch target holds the final injected value', () => {
    expect(injectionBatch().find('/tgt')?.value).toBe('f(x)');
  });

  it('r7-port.mjs:338 X3c the commit edge includes the final injected value', () => {
    const root = injectionBatch();
    expect(root.outputValue).toEqual({ src: 'x', tgt: 'f(x)' });
    expect(root.diagnostics.status).toBe('stable');
  });

  it('WRITE-015 applies each batch member’s automatic-write option', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        src: { type: 'string' },
        target: {
          type: 'string',
          controls: {
            derived: '../src === undefined ? undefined : ../src + "!"',
          },
        },
      },
    });
    root.setValue({});
    root.batch(() => {
      requireNode(root, '/src').setValue(
        'A',
        SetValueOption.DisableAutomaticWrites,
      );
      requireNode(root, '/src').setValue(
        'B',
        SetValueOption.EnableAutomaticWrites,
      );
    });
    expect(root.outputValue).toEqual({ src: 'B', target: 'B!' });
    expect(requireNode(root, '/target').value).toBe('B!');
  });

  it('CONTROLS-079 refuses a public write from an injectTo callback', () => {
    // This callback mutates its captured tree; shipping execution invokes it once.
    let root: FieldNode | undefined;
    const created = makeFieldNodeTree({
      type: 'object',
      properties: {
        src: {
          type: 'string',
          controls: {
            injectTo: () => {
              root?.find('/target')?.setValue('callback');
              return {};
            },
          },
        },
        target: { type: 'string' },
      },
    });
    root = created.root;
    root.setValue({ src: 'start' });
    expect(root.find('/target')?.value).toBeUndefined();
  });

  it('EVENT-066 delivers resetInteraction state changes in the same commit', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        clear: { type: 'boolean' },
        target: { type: 'string', controls: { resetInteraction: '../clear' } },
      },
    });
    root.setValue({ clear: false, target: 'X' });
    const target = requireNode(root, '/target');
    target.setState({
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    });
    const delivered: number[] = [];
    target.subscribe((event) => {
      delivered.push(event.type);
    });
    requireNode(root, '/clear').setValue(true);
    expect(target.state).toMatchObject({
      [FieldNodeState.Edited]: false,
      [FieldNodeState.Touched]: false,
    });
    expect(
      delivered.some((type) => !!(type & FieldNodeEventType.UpdateState)),
    ).toBe(true);
  });

  it('WRITE-096 marks whole replacement UpdateValue with callerReplace source', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        a: { type: 'string' },
      },
    });
    root.setValue({ a: 'old' });
    const sources: unknown[] = [];
    root.subscribe((event) => {
      if (event.type & FieldNodeEventType.UpdateValue)
        sources.push(event.options?.[FieldNodeEventType.UpdateValue]);
    });
    root.setValue({ a: 'new' });
    expect(sources).toEqual([{ source: 'callerReplace' }]);
  });

  it('EVENT-064 separates calculated-state and effective-schema event bits', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        show: { type: 'boolean' },
        target: { type: 'string', controls: { visible: '../show' } },
      },
    });
    root.setValue({ show: false, target: 'X' });
    const target = requireNode(root, '/target');
    const delivered: number[] = [];
    target.subscribe((event) => {
      delivered.push(event.type);
    });
    requireNode(root, '/show').setValue(true);
    expect(target.isVisible).toBe(true);
    expect(
      delivered.some(
        (type) => !!(type & FieldNodeEventType.UpdateControlledProperties),
      ),
    ).toBe(true);
    expect(
      delivered.every((type) => !(type & FieldNodeEventType.UpdateJsonSchema)),
    ).toBe(true);
  });
});
