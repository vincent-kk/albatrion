import { describe, expect, it } from 'vitest';

import { setValue } from '@winglet/json/pointer-manipulator';

import { describeThrown } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/describeThrown';
import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormErrorCode } from '@/schema-form/errors';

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
      { address: '../../../up', target: ['up'] },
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
        if (target) {
          expect(root.outputValue).toEqual(
            setValue(expected, target, replacement),
          );
          expect(thrown).toBeUndefined();
          expect(reports).toEqual([]);
        } else {
          expect(root.outputValue).toEqual(expected);
          expect(thrown).toBe(FormErrorCode.InjectTargetMissing);
          expect(reports).toHaveLength(1);
          expect(reports[0]).toMatchObject({
            level: 'error',
            code: FormErrorCode.InjectTargetMissing,
            origin: 'write',
            path: address,
            details: { sourcePath, cause: address },
          });
        }
      },
    );
  },
);
