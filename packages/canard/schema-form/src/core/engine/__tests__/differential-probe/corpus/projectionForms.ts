import type { ProbeForm } from '../types';

/**
 * Generate public reads around omitted values, virtual addresses, and sequence shape.
 * @returns Independent forms whose projection rules can be observed at the boundary.
 */
export function projectionForms(): ProbeForm[] {
  const string = { type: 'string' };
  const number = { type: 'number' };
  return [
    {
      name: 'empty-string-output',
      schema: {
        type: 'object',
        properties: {
          omit: string,
          keep: { ...string, options: { omitEmpty: false } },
          list: { type: 'array', items: string },
        },
      },
      data: { omit: '', keep: '', list: [''] },
      operations: [
        { path: '/omit', value: 'filled' },
        { path: '/omit', value: '' },
      ],
    },
    {
      name: 'ordered-present-control',
      schema: {
        type: 'object',
        controls: {
          fields: [
            {
              targets: ['shadowed', 'inherited'],
              controls: { inactiveValue: 'fields' },
            },
          ],
        },
        properties: {
          open: { type: 'boolean' },
          shadowed: {
            ...string,
            controls: { active: '../open', inactiveValue: undefined },
          },
          inherited: { ...string, controls: { active: '../open' } },
        },
      },
      data: { open: true, shadowed: 'before', inherited: 'before' },
      operations: [
        { path: '/open', value: false },
        { path: '/open', value: true },
      ],
    },
    {
      name: 'virtual-address-reads',
      schema: {
        type: 'object',
        properties: {
          left: string,
          right: string,
          visible: {
            type: 'boolean',
            controls: { active: '../pair/1 === undefined' },
          },
          formula: {
            ...string,
            controls: {
              derived: '../pair === undefined ? "absent" : "present"',
              watch: ['../pair/1'],
            },
          },
        },
        options: { virtual: { pair: { fields: ['left', 'right'] } } },
      },
      data: { left: 'L', right: 'R', visible: true },
      operations: [
        { path: '/formula', value: 'manual' },
        { path: '/right', value: 'next' },
      ],
    },
    {
      name: 'virtual-handler-tuple',
      schema: {
        type: 'object',
        properties: { left: string, right: string, receipt: string },
        options: {
          virtual: {
            pair: {
              fields: ['left', 'right'],
              controls: {
                injectTo: (value: unknown) =>
                  Array.isArray(value)
                    ? { '/receipt': value.join(':') }
                    : undefined,
              },
            },
          },
        },
      },
      data: { left: 'L', right: 'R' },
      operations: [{ path: '/right', value: 'next' }],
    },
    {
      name: 'first-item-placeholder-kind',
      schema: {
        type: 'object',
        properties: {
          kind: string,
          list: {
            type: 'array',
            allOf: [
              {
                controls: { active: '#/kind === "object"' },
                items: { type: 'object', properties: { x: number } },
              },
              {
                controls: { active: '#/kind === "array"' },
                items: { type: 'array', items: number },
              },
            ],
          },
        },
      },
      data: { kind: 'array', list: [[7]] },
      operations: [
        { path: '/kind', value: 'neither' },
        { path: '/kind', value: 'array' },
      ],
    },
    {
      name: 'untemplated-tuple-extras',
      identityPaths: ['/0', '/1'],
      schema: {
        type: 'array',
        prefixItems: [string, string],
        items: false,
      },
      data: ['a', 'b', 'c', 'd'],
      operations: [
        { kind: 'remove', path: '', index: 0 },
        { kind: 'push', path: '', value: 'e' },
        { kind: 'insert', path: '', index: 2, value: 'extra' },
      ],
    },
    {
      name: 'form-and-subtree-reset',
      schema: { type: 'array', items: string },
      data: ['original'],
      operations: [
        { kind: 'push', path: '', value: 'new' },
        { kind: 'reset', path: '' },
        { kind: 'form-reset', value: ['original'] },
      ],
    },
  ];
}
