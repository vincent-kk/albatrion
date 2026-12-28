import { describe, expect, it } from 'vitest';

import { setValue } from '@winglet/json/pointer-manipulator';

import { describeThrown } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/describeThrown';
import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormErrorCode } from '@/schema-form/errors';

import { play } from '../play';
import { buildInjectionAddressForm } from './injectionAddresses/buildInjectionAddressForm';

describe.each([
  { sourcePath: '/source', sourceSteps: ['source'], parent: [] },
  {
    sourcePath: '/rows/1/source',
    sourceSteps: ['rows', '1', 'source'],
    parent: ['rows', '1'],
  },
])(
  'injection addresses from $sourcePath',
  ({ sourcePath, sourceSteps, parent }) => {
    it.each([
      { address: '', target: sourceSteps },
      { address: 'x', target: [...sourceSteps, 'x'] },
      { address: './x', target: [...sourceSteps, 'x'] },
      { address: '../x', target: [...parent, 'x'] },
      { address: '../../../up', target: sourceSteps.length === 3 ? ['up'] : null },
      { address: '/x/y', target: ['x', 'y'] },
      { address: '/a/./b', target: ['a', 'b'] },
      { address: '@', target: undefined },
      { address: '/x/@', target: undefined },
      { address: '/x/*', target: undefined },
      { address: '/a~1b', target: ['a/b'] },
      { address: '/x/%40', target: ['x', '@'] },
      { address: '/object/1', target: ['object', '1'] },
      { address: '/values/1', target: ['values', '1'] },
    ])(
      'resolves or refuses "$address" when returned by a handler',
      ({ address, target }) => {
        const { schema, initial, caller, replacement } =
          buildInjectionAddressForm(sourcePath, address);
        const { root, reports, thrownErrors } = startSceneRun(
          { schema },
          initial,
        );
        const source = root.find(sourcePath);
        if (!source) throw new Error('Expected a live handler source');
        expect(thrownErrors).toEqual([]);

        const expected = setValue(
          structuredClone(initial),
          sourceSteps,
          structuredClone(caller),
        );
        let thrown: string | undefined;
        try {
          source.setValue(caller);
        } catch (error) {
          thrown = describeThrown(error);
        }
        const reference = play(schema, initial, {
          path: sourcePath,
          value: caller,
        });
        expect(reference.error).toBeUndefined();
        const outputs = [root.outputValue, reference.readings.get('')?.output];
        if (target !== undefined) {
          const written = target ? setValue(expected, target, replacement) : expected;
          expect(outputs).toEqual([written, written]);
          expect(thrown).toBeUndefined();
          expect(reports).toEqual([]);
          expect(reference.failures).toBeUndefined();
        } else {
          expect(outputs).toEqual([expected, expected]);
          expect(thrown).toBe(FormErrorCode.InjectTargetMissing);
          expect(reports).toHaveLength(1);
          expect(reference.failures).toHaveLength(1);
          const report = refusedTarget(address, sourcePath);
          expect(reports[0]).toMatchObject(report);
          expect(reference.failures?.[0]).toMatchObject(report);
        }
      },
    );
  },
);

it('applies the other entries of a return with a refused one', () => {
  const schema = {
    type: 'object',
    properties: {
      source: {
        type: 'string',
        controls: {
          inject: (value: unknown) =>
            value === 'fire'
              ? [
                  ['/first', 'replaced'],
                  ['/target/@', 'refused'],
                  ['/last', 'replaced'],
                ]
              : undefined,
        },
      },
      peer: {
        type: 'string',
        controls: {
          derived: '../source',
          inject: (value: unknown) =>
            value === 'fire' ? { '/accepted': 'written' } : undefined,
        },
      },
      first: { type: 'string' },
      last: { type: 'string' },
      accepted: { type: 'string' },
      target: { type: 'object', properties: { '@': { type: 'string' } } },
    },
  } satisfies Parameters<typeof startSceneRun>[0]['schema'];
  const initial = {
    source: 'idle',
    first: 'held first',
    last: 'held last',
    accepted: 'held peer',
    target: { '@': 'held target' },
  };
  const { root, reports, thrownErrors } = startSceneRun({ schema }, initial);
  const source = root.find('/source');
  if (!source) throw new Error('Expected a live handler source');
  expect(thrownErrors).toEqual([]);

  expect(() => source.setValue('fire')).toThrow(
    expect.objectContaining({ code: FormErrorCode.InjectTargetMissing }),
  );
  const expected = {
    ...initial,
    source: 'fire',
    peer: 'fire',
    accepted: 'written',
  };
  const reference = play(schema, initial, { path: '/source', value: 'fire' });
  // The step reference drops the whole return; the engine drops only the entry without a target.
  expect(reference.readings.get('')?.output).toEqual(expected);
  expect(root.outputValue).toEqual({
    ...expected,
    first: 'replaced',
    last: 'replaced',
  });
  expect(reference.error).toBeUndefined();
  expect(reports).toHaveLength(1);
  expect(reference.failures).toHaveLength(1);
  const report = refusedTarget('/target/@', '/source');
  expect(reports[0]).toMatchObject(report);
  expect(reference.failures?.[0]).toMatchObject(report);
});

it('reports a refused handler attachment at the load boundary', () => {
  const schema = {
    type: 'object',
    properties: {
      source: {
        type: 'string',
        controls: { inject: () => ({ '@': 'refused' }) },
      },
    },
  } satisfies Parameters<typeof startSceneRun>[0]['schema'];
  const initial = { source: 'stored' };
  const { root, reports, thrownErrors } = startSceneRun({ schema }, initial);
  expect(thrownErrors).toEqual([`load ${FormErrorCode.InjectTargetMissing}`]);
  expect(root.outputValue).toEqual(initial);
  expect(reports).toHaveLength(1);
  const report = refusedTarget('@', '/source', 'load');
  expect(reports[0]).toMatchObject(report);

  const reference = play(schema, initial);
  expect(reference.readings.get('')?.output).toEqual(initial);
  expect(reference.error).toBeUndefined();
  expect(reference.failures).toHaveLength(1);
  expect(reference.failures?.[0]).toMatchObject(report);
});

/**
 * Describe the report for a failed resolution, excluding presentation fields.
 * @param address - Pointer returned by the handler.
 * @param sourcePath - Field whose handler fired.
 * @param origin - Public operation at which the handler fired.
 * @returns The shared edge report reading.
 */
function refusedTarget(
  address: string,
  sourcePath: string,
  origin: 'write' | 'load' = 'write',
) {
  return {
    level: 'error',
    code: FormErrorCode.InjectTargetMissing,
    origin,
    path: address,
    details: { sourcePath, cause: address },
  };
}
