
import { act } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { FormErrorCode } from '../../index';
import { mountEngineForm } from './fixtures/mountEngineForm';
import { nestedLists, deepestDepth, recursiveListDefinitions } from './fixtures/engineDiagnostics.setup';

afterEach(() => vi.unstubAllGlobals());

it.each([300, 1000])(
  'reports recursive shape divergence while loading depth %s',
  (depth) => {
    type Item = { value: string; children?: Item[] };
    let value: Item = { value: 'leaf' };
    for (let index = 0; index < depth; index++)
      value = { value: 'parent', children: [value] };
    const onError = vi.fn();
    const reportError = vi.fn();
    vi.stubGlobal('reportError', reportError);
    mountEngineForm({
      jsonSchema: {
        $defs: {
          item: {
            type: 'object',
            properties: {
              value: { type: 'string' },
              children: { type: 'array', items: { $ref: '#/$defs/item' } },
            },
          },
        },
        $ref: '#/$defs/item',
      },
      defaultValue: value,
      onError,
    });
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ code: FormErrorCode.RecursiveShapeDiverged }),
    );
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ code: FormErrorCode.RecursiveShapeDiverged }),
    );
  },
);

const gatedRecursiveList = {
  $defs: recursiveListDefinitions,
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    list: {
      $ref: '#/$defs/list',
      controls: { active: '../on === true' },
    },
  },
} as const;

it.each([
  ['loads', 512, undefined],
  ['loads', 513, FormErrorCode.RecursiveShapeDiverged],
  ['activates', 512, undefined],
] as const)(
  '%s a value whose deepest node would sit %i levels below the root with error %s',
  (path, deepest, code) => {
    const onError = vi.fn();
    vi.stubGlobal('reportError', vi.fn());
    const root =
      path === 'loads'
        ? mountEngineForm({
            jsonSchema: {
              $defs: recursiveListDefinitions,
              $ref: '#/$defs/list',
            },
            defaultValue: nestedLists(deepest + 1),
            onError,
          })
        : mountEngineForm({
            jsonSchema: gatedRecursiveList,
            defaultValue: { on: false, list: nestedLists(deepest) },
            onError,
          });
    if (path === 'activates') {
      expect(root.find('/list')).toBeNull();
      const switchNode = root.find('/on');
      if (!switchNode) throw new Error('Expected the list switch');
      expect(() => act(() => switchNode.setValue(true))).not.toThrow();
    }
    expect(onError.mock.calls.map(([record]) => record.code)).toEqual(
      code ? [code] : [],
    );
    expect(deepestDepth(root)).toBe(code ? deepest - 1 : deepest);
  },
);

it.each([513, 600])(
  'activating a retained deep list creates no node below depth 512 (input depth %i)',
  (depth) => {
    const onError = vi.fn();
    vi.stubGlobal('reportError', vi.fn());
    const root = mountEngineForm({
      jsonSchema: gatedRecursiveList,
      defaultValue: { on: false, list: nestedLists(depth) },
      onError,
    });
    expect(root.find('/list')).toBeNull();
    expect(onError.mock.calls.map(([record]) => record.code)).toEqual([
      FormErrorCode.RecursiveShapeDiverged,
    ]);
    onError.mockClear();
    const switchNode = root.find('/on');
    if (!switchNode) throw new Error('Expected the list switch');

    expect(() => act(() => switchNode.setValue(true))).not.toThrow();

    expect(onError).not.toHaveBeenCalled();
    expect(root.diagnostics.status).toBe('stable');
    expect(deepestDepth(root)).toBe(512);
  },
);
