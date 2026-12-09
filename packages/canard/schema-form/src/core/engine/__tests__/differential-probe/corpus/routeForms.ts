import type { ProbeForm } from '../types';

/**
 * Generate admitted shapes for the engine's distinct first-load and gate routes.
 * @param seed - Value supplied to the static default and gate input changes.
 * @returns Forms that select literal/default and predicate-based shapes.
 */
export function routeForms(seed: number): ProbeForm[] {
  const label = { type: 'string' };
  const property = { type: 'number' };
  return [
    {
      name: 'static-defaults',
      schema: {
        type: 'object',
        properties: {
          count: { ...property, default: seed },
          label: { ...label, default: 'initial' },
        },
      },
      data: undefined,
      operations: [
        { path: '/count', value: seed + 1 },
        { path: '', value: { count: seed + 1, label: 'initial' } },
        { kind: 'reload-output' },
      ],
    },
    {
      name: 'literal-branch-table',
      schema: {
        type: 'object',
        properties: { kind: label },
        oneOf: Array.from({ length: 5 }, (_, index) => ({
          controls: { active: `./kind === 'kind_${index}'` },
          properties: {
            [`text_${index}`]: { ...label, default: 'value' },
            [`count_${index}`]: { ...property, default: index },
          },
        })),
      },
      data: { kind: 'kind_0' },
      operations: [
        { kind: 'input', path: '/kind', value: 'kind_4' },
        { path: '/kind', value: 'kind_0' },
      ],
    },
    {
      name: 'predicate-branch-table',
      schema: {
        type: 'object',
        properties: { kind: label },
        allOf: [
          {
            if: { properties: { kind: { const: 'yes' } }, required: ['kind'] },
            then: { properties: { extra: label, count: property } },
          },
          {
            if: { properties: { kind: { const: 'no' } }, required: ['kind'] },
            then: { properties: { other: label } },
          },
        ],
      },
      data: { kind: 'yes' },
      operations: [
        { path: '/kind', value: 'no' },
        { path: '/kind', value: 'yes' },
      ],
    },
  ];
}
