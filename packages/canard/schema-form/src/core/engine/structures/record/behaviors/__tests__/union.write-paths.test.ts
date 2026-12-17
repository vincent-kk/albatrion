import { describe, expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import {
  SetValueOption,
  finishFieldNodeInput,
  isUnionNode,
  mountFieldNode,
  writeFieldNodeInput,
} from '@/schema-form/core/surface';

// filid:contract union-rule-a
describe('TEST-077 union write paths', () => {
  it('interprets a root caller replacement through the unordered static list', () => {
    const { root } = makeFieldNodeTree({ type: ['number', 'boolean'] });
    root.setValue('42');
    expect(isUnionNode(root)).toBe(true);
    expect(root.value).toBe(42);
    expect(root.outputValue).toBe(42);
    expect(root.isMisfit).toBe(false);
  });

  it('interprets a nested node write without replacing its sibling', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        a: { type: ['number', 'boolean'] },
        keep: { type: 'string' },
      },
    });
    root.setValue({ a: 1, keep: 'retained' });
    root.find('/a')?.setValue('false');
    expect(root.find('/a')?.source).toBe('false');
    expect(root.outputValue).toEqual({ a: false, keep: 'retained' });
  });

  it('resetSubtree reinterprets its saved load value', () => {
    const { root } = makeFieldNodeTree(
      {
        type: 'object',
        properties: {
          a: { type: ['number', 'boolean'] },
        },
      },
      { snapshot: { a: '42' } },
    );
    root.setValue({ a: false });
    root.find('/a')?.resetSubtree();
    expect(root.find('/a')?.source).toBe('42');
    expect(root.outputValue).toEqual({ a: 42 });
  });

  it('Merge preserves omitted keys in an object-valued union', () => {
    const { root } = makeFieldNodeTree({ type: ['object', 'string'] });
    root.setValue({ old: 1 });
    root.setValue({ next: 2 }, SetValueOption.Merge);
    expect(root.source).toEqual({ old: 1, next: 2 });
    expect(root.value).toEqual({ old: 1, next: 2 });
    expect(root.outputValue).toEqual({ old: 1, next: 2 });
    expect(root.children).toBeNull();
  });

  it('Merge preserves nested extra keys in a union with declared properties', () => {
    const schema = {
      type: ['object', 'string'],
      properties: { a: { type: 'string' } },
    } as const;
    const { root } = makeFieldNodeTree(schema, {
      snapshot: { a: '1', x: { p: 1 } },
    });
    mountFieldNode(root);
    root.setValue({ x: { q: 2 } }, SetValueOption.Merge);
    const twin = makeFieldNodeTree(schema, {
      snapshot: { a: '1', x: { p: 1, q: 2 } },
    });
    mountFieldNode(twin.root);
    expect(root.outputValue).toStrictEqual(twin.root.outputValue);
  });

  it.each([
    { layout: {}, label: 'whole' },
    { layout: { properties: { old: { type: 'number' } } }, label: 'split' },
  ] as const)(
    'Merge removes an undefined own key from a $label union object',
    ({ layout }) => {
      const { root } = makeFieldNodeTree(
        { type: ['object', 'string'], ...layout },
        { snapshot: { old: 1, k: 'v' } },
      );
      mountFieldNode(root);
      root.setValue({ k: undefined }, SetValueOption.Merge);
      expect(Object.keys(root.outputValue ?? {})).toEqual(['old']);
    },
  );

  it('copies a caller array once as a terminal whole value', () => {
    const item = { a: 2 };
    const value = [1, item];
    const { root } = makeFieldNodeTree({ type: ['array', 'string'] });
    root.setValue(value);
    const source = root.source;
    expect(source).toEqual([1, { a: 2 }]);
    expect(source).not.toBe(value);
    expect(root.outputValue).toBe(source);
    expect(root.children).toBeNull();

    item.a = 9;
    value.push(3);
    expect(root.source).toBe(source);
    expect(root.outputValue).toEqual([1, { a: 2 }]);
  });

  it('keeps a string draft unchanged during a direct union write', () => {
    const { root } = makeFieldNodeTree({
      type: ['string', 'boolean'],
      options: { trim: true },
    });
    root.setValue('  text  ');
    expect(root.source).toBe('  text  ');
    expect(root.outputValue).toBe('  text  ');
    root.setValue(false);
    expect(root.outputValue).toBe(false);
  });

  it('25C-11 exposes the seven PR-2 runtime node.type values including virtual', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        s: { type: 'string' },
        n: { type: 'number' },
        b: { type: 'boolean' },
        z: { type: 'null' },
        o: { type: 'object' },
        u: { type: ['string', 'number'] },
      },
      options: { virtual: { v: { fields: ['s'] } } },
    });
    root.setValue({ s: 'text', n: 1, b: true, z: null, o: {}, u: 'value' });
    expect(
      ['', '/s', '/n', '/b', '/z', '/u', '/v'].map(
        (path) => root.find(path)?.type,
      ),
    ).toEqual([
      'object',
      'string',
      'number',
      'boolean',
      'null',
      'union',
      'virtual',
    ]);
  });

  it('TEST-077 derived writes through the effective union list', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
        target: {
          type: ['number', 'boolean'],
          controls: { derived: '../source' },
        },
      },
    });
    root.setValue({ source: '42' });
    expect(root.find('/target')?.source).toBe('42');
    expect(root.find('/target')?.isMisfit).toBe(false);
  });

  it('TEST-077 injectTo writes through the effective union list', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        source: {
          type: 'string',
          controls: {
            injectTo: (value: unknown) => ({ '../target': value }),
          },
        },
        target: { type: ['number', 'boolean'] },
      },
    });
    root.setValue({ source: '42' });
    expect(root.find('/target')?.source).toBe('42');
    expect(root.find('/target')?.isMisfit).toBe(false);
  });
  it('TEST-077 stage 07 (PR-7): finished string input applies trim', () => {
    const { root } = makeFieldNodeTree({
      type: ['string', 'number'],
      options: { trim: true },
    });
    writeFieldNodeInput(root, ' 42 ');
    expect(isUnionNode(root)).toBe(true);
    expect(root.source).toBe(' 42 ');
    expect(root.outputValue).toBe(' 42 ');
    finishFieldNodeInput(root);
    expect(root.source).toBe('42');
    expect(root.value).toBe('42');
    expect(root.outputValue).toBe('42');
    expect(root.isMisfit).toBe(false);

    writeFieldNodeInput(root, 42);
    finishFieldNodeInput(root);
    expect(root.source).toBe(42);
    expect(root.outputValue).toBe(42);
    expect(root.isMisfit).toBe(false);
  });
  it('25C-11 completes all eight node.type values with the array node', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        s: { type: 'string' },
        n: { type: 'number' },
        b: { type: 'boolean' },
        z: { type: 'null' },
        o: { type: 'object' },
        u: { type: ['string', 'number'] },
        a: { type: 'array', items: { type: 'string' } },
      },
      options: { virtual: { v: { fields: ['s'] } } },
    });
    root.setValue({
      s: 'text',
      n: 1,
      b: true,
      z: null,
      o: {},
      u: 'value',
      a: ['x'],
    });
    expect(
      ['', '/s', '/n', '/b', '/z', '/u', '/v', '/a'].map(
        (path) => root.find(path)?.type,
      ),
    ).toEqual([
      'object',
      'string',
      'number',
      'boolean',
      'null',
      'union',
      'virtual',
      'array',
    ]);
  });
});
