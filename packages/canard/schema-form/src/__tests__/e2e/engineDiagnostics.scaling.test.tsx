
import { act } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { isArray } from '@winglet/common-utils/filter';

import { FormErrorCode, type FormProps, type JSONSchema } from '../../index';
import { mountEngineForm } from './fixtures/mountEngineForm';
import { nestedLists, deepestDepth, recursiveListDefinitions } from './fixtures/engineDiagnostics.setup';

afterEach(() => vi.unstubAllGlobals());

it.each([
  ['a caller write', '/list', undefined],
  ['a sibling injection', '/on', '#/properties/on/controls/injectTo'],
  ['an own-field injection', '/list', '#/properties/list/controls/injectTo'],
  ['a default', '/list', '#/properties/list/default'],
] as const)(
  'cuts a recursive value and reports its supplier for %s',
  (supplier, sourcePath, schemaPath) => {
    const deep = nestedLists(600);
    const list: JSONSchema = {
      $ref: '#/$defs/list',
      ...(supplier === 'a default' && { default: deep }),
      ...(supplier === 'an own-field injection' && {
        controls: {
          injectTo: (value) =>
            isArray(value) && value.length === 2 ? { '/list': deep } : {},
        },
      }),
    };
    const onError = vi.fn<NonNullable<FormProps['onError']>>();
    vi.stubGlobal('reportError', vi.fn());
    const root = mountEngineForm({
      jsonSchema: {
        $defs: recursiveListDefinitions,
        type: 'object',
        properties: {
          list,
          on: {
            type: 'boolean',
            ...(supplier === 'a sibling injection' && {
              controls: {
                injectTo: (value) => (value === true ? { '/list': deep } : {}),
              },
            }),
          },
        },
      },
      defaultValue: { on: false },
      onError,
    });
    const code = FormErrorCode.RecursiveShapeDiverged;
    if (supplier !== 'a default') {
      const source = root.find(sourcePath);
      if (!source) throw new Error('Expected the supplying field');
      const trigger =
        supplier === 'a caller write'
          ? deep
          : supplier === 'a sibling injection'
            ? true
            : [[], []];
      expect
        .soft(() => act(() => source.setValue(trigger)))
        .toThrow(expect.objectContaining({ code }));
    }

    expect.soft(onError.mock.calls.map(([record]) => record)).toEqual([
      expect.objectContaining({
        code,
        path: '/list' + '/0'.repeat(512),
        ...(schemaPath && {
          schemaPath,
          details: expect.objectContaining({ sourcePath }),
        }),
        origin: supplier === 'a default' ? 'load' : 'write',
      }),
    ]);
    expect.soft(root.diagnostics.status).toBe('degraded');
    expect.soft(deepestDepth(root)).toBe(512);
    expect(root.find('/list')?.value).toEqual(nestedLists(512, [undefined]));
  },
);
