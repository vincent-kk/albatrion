import type { HandlerContext } from '../../step-reference/types';
import type { ProbeForm } from '../types';

/**
 * Forward a value with the context label visible at the handler invocation.
 * @param value - Published source value.
 * @param inputs - Handler snapshot at the current solution.
 * @returns A receipt at the sibling field.
 */
function receipt(value: unknown, inputs: HandlerContext) {
  return { '../receipt': String(value) + ':' + String(inputs.context.label) };
}

/**
 * Exercise the effects of replacing form context through public operations.
 * @returns Focused histories for context-dependent declarations.
 */
export function contextForms(): ProbeForm[] {
  return [
    {
      name: 'context-replaces-keys',
      schema: {
        type: 'object',
        properties: {
          value: { type: 'number', controls: { active: '@.open === true' } },
        },
      },
      data: { value: 2 },
      context: { open: true },
      operations: [
        { kind: 'context', value: { unrelated: true } },
        { kind: 'context', value: { open: true } },
      ],
    },
    {
      name: 'context-derived-value-fires-handler',
      schema: {
        type: 'object',
        properties: {
          source: {
            type: 'string',
            controls: { derived: '@.label', injectTo: receipt },
          },
          receipt: { type: 'string' },
        },
      },
      data: {},
      context: { label: 'before' },
      operations: [{ kind: 'context', value: { label: 'after' } }],
    },
    {
      name: 'context-alone-keeps-handler-idle',
      schema: {
        type: 'object',
        properties: {
          source: { type: 'string', controls: { injectTo: receipt } },
          receipt: { type: 'string' },
        },
      },
      data: { source: 'initial' },
      context: { label: 'before' },
      operations: [
        { kind: 'context', value: { label: 'before' } },
        { kind: 'context', value: { label: 'after' } },
        { path: '/source', value: 'written' },
      ],
    },
    {
      name: 'context-gate-retires-derived-source',
      schema: {
        type: 'object',
        properties: {
          value: {
            type: 'number',
            controls: { active: '@.open === true', derived: '@.sample' },
          },
        },
      },
      data: {},
      context: { open: true, sample: 1 },
      operations: [{ kind: 'context', value: { open: false, sample: 2 } }],
    },
    {
      name: 'context-replacement-between-batch-reads',
      schema: {
        type: 'object',
        properties: {
          source: { type: 'string', controls: { injectTo: receipt } },
          receipt: { type: 'string' },
        },
      },
      data: { source: 'initial' },
      context: { label: 'before' },
      operations: [
        {
          kind: 'batch',
          writes: [
            { path: '/source', value: 'first' },
            { kind: 'context', value: { label: 'after' } },
            { path: '/source', value: 'last' },
          ],
        },
      ],
    },
    {
      name: 'subtree-reset-after-context-replacement',
      schema: {
        type: 'object',
        properties: {
          value: { type: 'string', controls: { derived: '@.label' } },
        },
      },
      data: { value: 'saved' },
      context: { label: 'before' },
      operations: [
        { kind: 'context', value: { label: 'after' } },
        { kind: 'reset', path: '/value' },
      ],
    },
  ];
}
