import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { discriminatedBranches } from '../../step-reference/branchSelectors';
import { trimmedWatchSchema } from '../../step-reference/trimmedWatchSchema';
import type { ProbeForm } from '../types';

/** Number used as a field in structural forms. */
const number = { type: 'number' };
/** String used as a field in structural forms. */
const string = { type: 'string' };

/**
 * Generate forms that vary storage shape and cover binding operations.
 * @param seed - Value variation used within the same structural forms.
 * @returns A tuple, recursion, discriminators, and an operation-complete static workload.
 */
export function structureForms(seed: number): ProbeForm[] {
  const names = [
    'type',
    'default',
    'controls',
    'a%b',
    'a~b',
    'a/b',
    'a b',
    '한글',
  ];
  return [
    {
      // The condition holds for the source and for what the chosen type reads. One that holds for the source alone does
      // not settle, and the reference, which reads the source, cannot judge it.
      name: 'typing-gate-holds-for-its-own-reading',
      compareReloadToReference: true,
      schema: {
        type: 'object',
        properties: { p: { type: ['string', 'number'] } },
        allOf: [
          {
            if: { properties: { p: { enum: [String(seed + 1), seed + 1] } } },
            then: { properties: { p: { type: 'number' } } },
            else: { properties: { p: { type: 'string' } } },
          },
        ],
      },
      data: { p: String(seed + 1) },
      operations: [
        { kind: 'reload-output' },
        { kind: 'load', value: { p: seed + 2 } },
      ],
    },
    {
      name: 'schema-metadata',
      schema: { type: 'string', description: 'An authored annotation' },
      data: 'visible',
    },
    {
      name: 'static-write-matrix',
      schema: {
        type: 'object',
        properties: {
          scalar: number,
          list: { type: 'array', items: number },
          box: { type: 'object', properties: { a: number, b: number } },
        },
      },
      data: { scalar: seed, list: [2, 3], box: { a: 4, b: 5 } },
      operations: [
        { path: '/scalar', value: seed + 1 },
        {
          path: '',
          value: { scalar: seed + 1, list: [2, 3], box: { a: 4, b: 5 } },
        },
        { path: '/box', merge: true, value: { a: 8 } },
        { path: '', merge: true, value: { box: { b: 9 } } },
        { path: '/box', value: { b: 7 } },
        { kind: 'input', path: '/scalar', value: 11 },
        { kind: 'push', path: '/list', value: 1 },
        { kind: 'insert', path: '/list', index: 0, value: 0 },
        { kind: 'remove', path: '/list', index: 1 },
        { kind: 'reset', path: '/box' },
        {
          kind: 'form-reset',
          value: { scalar: seed, list: [2, 3], box: { a: 4, b: 5 } },
        },
        { kind: 'clear', path: '/list' },
        { kind: 'context', value: { revision: 1 } },
        {
          kind: 'batch',
          writes: [
            { path: '/scalar', value: 12 },
            { kind: 'input', path: '/scalar', value: 13 },
            { kind: 'push', path: '/list', value: 14 },
            { kind: 'context', value: { revision: 2 } },
          ],
        },
        { kind: 'reload-output' },
        {
          kind: 'load',
          value: { scalar: seed + 8, list: [7], box: { a: 3, b: 4 } },
        },
      ],
    },
    {
      name: 'fixed-tuple',
      schema: {
        type: 'array',
        prefixItems: [number, { ...string, default: 'tuple' }],
        items: false,
      },
      data: [seed],
      operations: [
        { path: '/1', value: 'changed' },
        { path: '', value: [seed + 1] },
        { kind: 'reload-output' },
      ],
    },
    {
      name: 'computed-member',
      schema: {
        type: 'object',
        properties: {
          key: string,
          bag: { type: 'object', properties: { a: number, b: number } },
          value: { ...number, controls: { derived: '../bag[../key]' } },
        },
      },
      data: { key: 'a', bag: { a: seed, b: seed + 1 } },
      operations: [
        { path: '/key', value: 'b' },
        { path: '/bag/b', value: seed + 3 },
      ],
    },
    {
      name: 'context-controlled-presence',
      schema: {
        type: 'object',
        properties: {
          value: { ...number, controls: { active: '@.open === true' } },
        },
      },
      data: { value: seed },
      context: { open: true },
      operations: [
        { kind: 'context', value: { open: false } },
        { kind: 'context', value: { open: true } },
      ],
    },
    {
      name: 'literal-names',
      schema: {
        type: 'object',
        properties: Object.fromEntries(names.map((name) => [name, number])),
      },
      data: Object.fromEntries(names.map((name) => [name, seed])),
      operations: names.map((name, index) => ({
        path: appendSegment('', name),
        value: seed + index + 1,
      })),
    },
    {
      name: 'recursive-reference',
      schema: {
        $ref: '#/$defs/link',
        $defs: {
          link: {
            type: 'object',
            properties: {
              value: number,
              next: {
                $ref: '#/$defs/link',
                controls: { active: '../value > 0' },
              },
            },
          },
        },
      },
      data: { value: seed, next: { value: 0 } },
      operations: [
        { path: '/value', value: 0 },
        { path: '/value', value: seed },
        { kind: 'reload-output' },
      ],
    },
    ...['oneOf', 'anyOf'].map((keyword) => ({
      name: 'discriminated-' + keyword,
      schema: {
        type: 'object',
        properties: discriminatedBranches.properties,
        controls: discriminatedBranches.controls,
        [keyword]: discriminatedBranches.oneOf,
      },
      data: { tag: 'left' },
      operations: [
        { path: '/tag', value: 'right' },
        { path: '/tag', value: 'left' },
      ],
    })),
    {
      name: 'fixed-conditional',
      schema: {
        type: 'object',
        properties: { kind: { ...string, default: 'a' }, value: string },
        if: { properties: { kind: { const: 'a' } }, required: ['kind'] },
        then: { properties: { value: { minLength: 2 } } },
        else: { properties: { value: { minLength: 3 } } },
      },
      data: undefined,
      operations: [
        { path: '/kind', value: 'b' },
        { path: '/kind', value: 'a' },
      ],
    },
    {
      name: 'predicate-table',
      schema: {
        type: 'object',
        properties: { flag: { type: 'boolean' }, label: string },
        allOf: [
          {
            controls: { active: './flag === true' },
            properties: { label: { minLength: 2 } },
          },
        ],
      },
      data: { flag: true, label: 'yes' },
      operations: [
        { path: '/flag', value: false },
        { path: '/flag', value: true },
        { path: '/flag', value: true },
      ],
    },
    {
      name: 'virtual-group',
      schema: {
        type: 'object',
        properties: { a: number, b: number },
        options: { virtual: { pair: { fields: ['a', 'b'] } } },
      },
      data: { a: seed, b: 3 },
      operations: [
        { path: '/pair', value: [4, 5] },
        { path: '/pair', value: [4, 5] },
        { kind: 'reset', path: '/pair' },
      ],
    },
    {
      name: 'watch-and-trim',
      schema: trimmedWatchSchema,
      data: { source: 'first', list: ['item', 'last'] },
      operations: [
        { path: '/list/1', value: null },
        { path: '/source', value: 'second' },
        { kind: 'reload-output' },
      ],
    },
    {
      name: 'omitted-empty',
      schema: {
        type: 'object',
        properties: { label: { ...string, options: { omitEmpty: true } } },
      },
      data: { label: 'present' },
      operations: [{ path: '/label', value: '' }, { kind: 'reload-output' }],
    },
    {
      name: 'derived-condition-loop',
      schema: {
        type: 'object',
        properties: {
          value: { type: ['string', 'number'] },
          copy: {
            type: ['string', 'number'],
            controls: { derived: '../value' },
          },
        },
        allOf: [
          {
            controls: { active: './copy === "42"' },
            properties: { value: number },
          },
        ],
      },
      data: { value: 'off' },
      operations: [{ path: '/value', value: '42' }],
    },
    {
      name: 'inactive-array-null',
      schema: {
        type: 'object',
        properties: {
          flag: { type: 'boolean' },
          list: {
            type: 'array',
            items: string,
            controls: { active: '../flag === true' },
          },
        },
      },
      data: { flag: false, list: [null] },
      operations: [{ path: '/flag', value: true }],
    },
    {
      name: 'returning-array-birth-default',
      schema: {
        type: 'object',
        properties: {
          flag: { type: 'boolean' },
          list: {
            type: 'array',
            items: { ...string, default: 'born' },
            controls: { active: '../flag === true' },
          },
        },
      },
      data: { flag: true, list: ['set'] },
      operations: [
        { path: '/list/0', value: undefined },
        { path: '/flag', value: false },
        { path: '/flag', value: true },
      ],
    },
  ];
}
