import { describe, expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { mountFieldNode } from '@/schema-form/core/surface';

const records = (runtime: object) => Reflect.get(runtime, 'misfitRecords');

// filid:contract union-source
describe('TEST-077 union mismatch lamp', () => {
  it('turns the lamp on when a gate narrows the effective list', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        narrow: { type: 'boolean' },
        a: { type: ['string', 'number'] },
      },
      allOf: [
        {
          controls: { active: './narrow === true' },
          properties: { a: { type: 'number' } },
        },
      ],
    });
    root.setValue({ narrow: false, a: 'abc' });
    const a = root.find('/a');
    expect(a?.isMisfit).toBe(false);
    expect(a?.schemaType).toEqual(['string', 'number']);
    expect(Object.isFrozen(a?.schemaType)).toBe(true);
    const fixedType = a?.schemaType;
    root.find('/narrow')?.setValue(true);
    expect(a?.isMisfit).toBe(true);
    expect(a?.value).toBe(undefined);
    expect(a?.schemaType).toBe(fixedType);
    expect(a?.jsonSchema).toMatchObject({ type: ['number'] });
    expect(a?.schemaType).toBe(fixedType);
  });

  it('TEST-077 turns the lamp off when a gate widens the effective list again', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        narrow: { type: 'boolean' },
        a: { type: ['string', 'number'] },
      },
      allOf: [
        {
          controls: { active: './narrow === true' },
          properties: { a: { type: 'number' } },
        },
      ],
    });
    root.setValue({ narrow: true, a: 'abc' });
    const a = root.find('/a');
    expect(a?.isMisfit).toBe(true);
    root.find('/narrow')?.setValue(false);
    expect(a?.isMisfit).toBe(false);
    expect(root.misfits).toEqual([]);
    expect(a?.source).toBe('abc');
  });

  it('turns the lamp off when a later value matches the effective list', () => {
    const { root } = makeFieldNodeTree({ type: ['number', 'boolean'] });
    root.setValue('invalid');
    expect(root.isMisfit).toBe(true);
    root.setValue(1);
    expect(root.isMisfit).toBe(false);
    expect(root.misfits).toEqual([]);
  });

  it('memoizes misfits until the next commit and filters by subtree', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        group: {
          type: 'object',
          properties: {
            a: { type: ['number', 'boolean'] },
          },
        },
        other: { type: ['number', 'boolean'] },
      },
    });
    root.setValue({ group: { a: 'invalid' }, other: 'invalid' });
    const first = root.misfits;
    expect(first).toEqual(['/group/a', '/other']);
    expect(root.misfits).toBe(first);
    expect(root.find('/group')?.misfits).toEqual(['/group/a']);
    root.find('/other')?.setValue(1);
    expect(root.misfits).toEqual(['/group/a']);
    expect(root.misfits).not.toBe(first);
  });

  it('records MISFIT once while on and again after an off-to-on transition', () => {
    const { root, runtime } = makeFieldNodeTree({
      type: ['number', 'boolean'],
    });
    root.setValue('unconvertible');
    expect(root.isMisfit).toBe(true);
    expect(records(runtime)).toEqual([
      expect.objectContaining({
        level: 'warning',
        code: expect.stringMatching(/MISFIT$/),
        path: '',
        expected: {
          schemaType: root.schemaType,
          isNullable: false,
          effective: root.schemaType,
        },
        reason: 'unconvertible',
        source: 'callerReplace',
      }),
    ]);
    root.setValue('still invalid');
    expect(root.isMisfit).toBe(true);
    expect(records(runtime)).toEqual([]);
    root.setValue(1);
    expect(root.isMisfit).toBe(false);
    expect(records(runtime)).toEqual([]);
    root.setValue('unconvertible');
    expect(records(runtime)).toHaveLength(1);
  });

  it('records ambiguous candidates for 0 in string-or-boolean', () => {
    const { root, runtime } = makeFieldNodeTree({
      type: ['string', 'boolean'],
    });
    root.setValue(0);
    expect(root.source).toBe(0);
    expect(root.isMisfit).toBe(true);
    expect(records(runtime)).toEqual([
      expect.objectContaining({
        code: expect.stringMatching(/MISFIT$/),
        reason: 'ambiguous',
        candidates: expect.any(Array),
      }),
    ]);
  });

  it('resends one MISFIT record on each reset load', () => {
    const { root, runtime } = makeFieldNodeTree(
      { type: ['number', 'boolean'] },
      { snapshot: 'unconvertible' },
    );
    mountFieldNode(root);
    const expectedRecords = [
      expect.objectContaining({
        code: expect.stringMatching(/MISFIT$/),
        path: '',
        source: 'load',
      }),
    ];
    expect(root.isMisfit).toBe(true);
    expect(records(runtime)).toEqual(expectedRecords);
    for (const _ of [1, 2]) {
      root.resetSubtree();
      expect(root.isMisfit).toBe(true);
      expect(records(runtime)).toEqual(expectedRecords);
    }
  });
});
