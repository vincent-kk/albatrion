import { describe, expect, it } from 'vitest';

import { FormErrorCode } from '../../../../../errors';
import { blueprint } from '../compile';

// filid:contract recursion
describe('blueprint finite reference and shape graph', () => {
  it('accepts an ungated object recursion, including nullable recursion, as a shared back edge', () => {
    for (const type of ['object', ['object', 'null']]) {
      const result = blueprint({ type, properties: { next: { $ref: '#' } } });
      // The root is written in place, and every level below it comes by the reference.
      const level = result.root.childEntries[0].node;
      expect(result.nodes).toEqual([result.root, level]);
      expect(level.childEntries[0].node).toBe(level);
    }
  });
  it('accepts an ungated A-to-B-to-A object property cycle as a finite graph', () => {
    const schema = {
      $defs: {
        A: {
          type: 'object',
          properties: { b: { $ref: '#/$defs/B' } },
        },
        B: {
          type: 'object',
          properties: { a: { $ref: '#/$defs/A' } },
        },
      },
      $ref: '#/$defs/A',
    };
    const result = blueprint(schema);
    const b = result.root.childEntries[0].node;
    const a = b.childEntries[0].node;
    expect(result.nodes).toHaveLength(3);
    expect(a.childEntries[0].node).toBe(b);
  });
  it('shares an array item back-reference without expanding shape', () => {
    const result = blueprint({
      type: 'object',
      properties: { children: { type: 'array', items: { $ref: '#' } } },
    });
    const list = result.root.childEntries[0].node;
    const row = list.item!;
    expect(result.nodes).toEqual([result.root, list, row]);
    expect(row.childEntries[0].node).toBe(list);
  });
  it('cuts conditional property recursion with a finite graph', () => {
    const result = blueprint({
      type: 'object',
      if: { required: ['flag'] },
      then: { properties: { next: { $ref: '#' } } },
    });
    expect(result.nodes.length).toBeLessThan(4);
    expect(result.root.childEntries[0].declarations[0].gates).toHaveLength(1);
  });
  it('cuts terminal object recursion before making children', () => {
    const result = blueprint({
      type: 'object',
      options: { terminal: true },
      properties: { next: { $ref: '#' } },
    });
    expect(result.nodes).toHaveLength(1);
    expect(result.root.childEntries).toHaveLength(0);
  });
  it('cuts fragment reference cycles without treating them as shape', () => {
    const result = blueprint({
      type: 'object',
      allOf: [{ $ref: '#' }],
      properties: { name: { type: 'string' } },
    });
    expect(result.nodes).toHaveLength(2);
    expect(result.fragments.length).toBeLessThan(5);
  });

  it('preserves conditional fields rule application separately from its active condition', () => {
    const result = blueprint({
      type: 'object',
      properties: {
        parent: {
          type: 'object',
          properties: { child: { $ref: '#/properties/parent' } },
          controls: {
            active: './parentOn',
            fields: [{ targets: ['child'], controls: { active: './childOn' } }],
          },
        },
      },
    });
    const parent = result.root.childEntries[0].node;
    const gates = parent.childEntries[0].declarations[0].gates;
    const gate = gates.find((item) =>
      item.schemaPath.endsWith('/controls/fields/0/controls/active'),
    )!;
    expect(gate.condition).toBe('./childOn');
    expect(gate).not.toHaveProperty('appliesWhen');
    const owner = gates.findIndex((item) => item.condition === './parentOn');
    expect(owner).toBeGreaterThanOrEqual(0);
    expect(owner).toBeLessThan(gates.indexOf(gate));
    expect(result.nodes.length).toBeLessThan(5);
  });

  it('retains referenced overlays and child shape for a gated-only property', () => {
    const result = blueprint({
      type: 'object',
      $defs: {
        child: { type: 'object', properties: { value: { type: 'number' } } },
      },
      if: {},
      then: { properties: { child: { $ref: '#/$defs/child' } } },
    });
    const child = result.root.childEntries[0].node;
    expect(
      child.declarations.some(
        (declaration) => declaration.schemaPath === '#/$defs/child',
      ),
    ).toBe(true);
    expect(child.childEntries.map((edge) => edge.name)).toEqual(['value']);
  });

  it('reports malformed reference URI decoding with the authored path and cause', () => {
    expect(() =>
      blueprint({ type: 'object', properties: { value: { $ref: '#/%' } } }),
    ).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
        details: expect.objectContaining({
          schemaPath: '#/properties/value',
          reference: '#/%',
          cause: expect.any(URIError),
        }),
      }),
    );
  });

  it('reports reference pointer failures without leaking the underlying exception', () => {
    const schema = {
      type: 'object',
      properties: { value: { $ref: '#invalid' } },
    };
    expect(() => blueprint(schema)).toThrow(
      expect.objectContaining({
        code: FormErrorCode.UnknownJsonSchema,
        details: expect.objectContaining({
          schemaPath: '#/properties/value',
          reference: '#invalid',
          cause: expect.objectContaining({ specific: 'INVALID_POINTER_TYPE' }),
        }),
      }),
    );
  });
});
