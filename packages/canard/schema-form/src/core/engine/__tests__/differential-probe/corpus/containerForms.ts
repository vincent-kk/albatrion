import type { ProbeForm } from '../types';

/**
 * Generate writes and selections that change the admissible container shape.
 * @returns Histories for descendant writes and alternative types at one path.
 */
export function containerForms(): ProbeForm[] {
  const string = { type: 'string' };
  const number = { type: 'number' };
  return [
    {
      name: 'automatic-write-under-null',
      schema: {
        type: 'object',
        properties: {
          box: {
            type: 'object',
            nullable: true,
            properties: {
              leaf: number,
              sibling: { ...string, default: 'ready' },
            },
          },
          send: {
            ...number,
            controls: {
              injectTo: (value: unknown) =>
                value === 1 ? { '/box/leaf': 7 } : undefined,
            },
          },
        },
      },
      data: { box: null, send: 0 },
      operations: [
        { path: '/send', value: 1 },
        { path: '/box', value: null },
        { path: '', merge: true, value: { box: { leaf: 8 } } },
      ],
    },
    {
      name: 'conditional-scalar-source',
      schema: {
        type: 'object',
        properties: { kind: string },
        allOf: [
          {
            controls: { active: './kind === "number"' },
            properties: { value: number },
          },
          {
            controls: { active: './kind === "string"' },
            properties: { value: string },
          },
        ],
      },
      data: { kind: 'number', value: '42' },
      operations: [
        { path: '/kind', value: 'string' },
        { path: '/value', value: '007' },
        { path: '/kind', value: 'number' },
        { path: '/kind', value: 'string' },
      ],
    },
    {
      name: 'conditional-container-shape',
      identityPaths: ['/value'],
      schema: {
        type: 'object',
        properties: { kind: string },
        allOf: [
          {
            controls: { active: './kind === "object"' },
            properties: {
              value: { type: 'object', properties: { leaf: string } },
            },
          },
          {
            controls: { active: './kind === "array"' },
            properties: { value: { type: 'array', items: number } },
          },
          {
            controls: { active: './kind === "string"' },
            properties: { value: string },
          },
        ],
      },
      data: { kind: 'object', value: { leaf: 'held' } },
      operations: [
        { path: '/kind', value: 'array' },
        { path: '/kind', value: 'object' },
        { path: '', merge: true, value: { kind: 'string', value: 'opaque' } },
        { path: '/kind', value: 'object' },
        { path: '', merge: true, value: { value: { leaf: 'written' } } },
        { path: '/kind', value: 'string' },
      ],
    },
  ];
}
