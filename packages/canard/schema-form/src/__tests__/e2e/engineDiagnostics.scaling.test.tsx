import { act } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { isArray } from '@winglet/common-utils/filter';

import { FormErrorCode, type FormProps, type JSONSchema } from '../../index';
import {
  deepestDepth,
  nestedLists,
  recursiveListDefinitions,
} from './fixtures/engineDiagnostics.setup';
import { mountEngineForm } from './fixtures/mountEngineForm';

afterEach(() => vi.unstubAllGlobals());

const deep = nestedLists(600);
/** A form with a recursive list, mounted without a value for it unless the list has a default. */
const mountList = (list: Partial<JSONSchema>, on: Partial<JSONSchema> = {}) => {
  const onError = vi.fn<NonNullable<FormProps['onError']>>();
  vi.stubGlobal('reportError', vi.fn());
  const root = mountEngineForm({
    jsonSchema: {
      $defs: recursiveListDefinitions,
      type: 'object',
      properties: {
        list: { $ref: '#/$defs/list', ...list },
        on: { type: 'boolean', ...on },
      },
    } as JSONSchema,
    defaultValue: { on: false },
    onError,
  });
  return {
    root,
    readReports: () => onError.mock.calls.map(([report]) => report),
  };
};
const failure = (origin: string, path: string) =>
  expect.objectContaining({
    code: FormErrorCode.BudgetExceeded,
    path,
    origin,
    details: expect.objectContaining({ cause: 'structureLimit' }),
  });

it.each([
  ['a caller write', '/list', deep, {}],
  [
    'a sibling injection',
    '/on',
    true,
    {
      controls: {
        inject: (value: unknown) => (value === true ? { '/list': deep } : {}),
      },
    },
  ],
] as const)(
  'refuses an input whose value passes the depth limit through %s, and keeps the form as it was',
  (_supplier, path, value, on) => {
    const { root, readReports } = mountList({}, on);
    expect(() => act(() => root.find(path)!.setValue(value))).toThrow(
      expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
    );
    expect(readReports()).toEqual([failure('write', path)]);
    expect(root.diagnostics.status).toBe('degraded');
    expect(root.value).toEqual({ on: false });
  },
);

it('loads no form when a default passes the depth limit', () => {
  const { root, readReports } = mountList({ default: deep });
  expect(readReports()).toEqual([failure('load', '')]);
  expect(root.diagnostics.status).toBe('degraded');
  expect(root.value).toBeUndefined();
});

it('keeps the new rows of a written list where the injection of the same list asks for a value past the limit', () => {
  const { root, readReports } = mountList({
    controls: {
      inject: (value: unknown) =>
        isArray(value) && value.length === 2 ? { '/list': deep } : {},
    },
  });
  act(() => root.find('/list')!.setValue([[], []]));
  expect(readReports()).toEqual([]);
  expect(root.find('/list')!.value).toEqual([[], []]);
  expect(deepestDepth(root)).toBe(2);
});
