import { isRecord } from '../../step-reference/isRecord';
import type { HandlerContext } from '../../step-reference/types';
import type { ProbeForm } from '../types';

/**
 * Generate small workloads that expose ordering, lineage, and commit defects.
 * @returns Independent witnesses with the earliest distinguishing caller input.
 */
export function invariantForms(): ProbeForm[] {
  const number = { type: 'number' };
  const string = { type: 'string' };
  return [
    {
      name: 'handler-mutates-arguments',
      schema: {
        type: 'object',
        properties: {
          rootLeak: string,
          box: {
            type: 'object',
            properties: {
              parentLeak: string,
              source: {
                type: 'object',
                properties: { n: number },
                controls: {
                  injectTo(value: unknown, context: HandlerContext) {
                    if (
                      !value ||
                      typeof value !== 'object' ||
                      !('n' in value) ||
                      value.n !== 2
                    )
                      return;
                    Reflect.set(value, 'extra', 'value mutation');
                    if (
                      context.rootValue &&
                      typeof context.rootValue === 'object'
                    )
                      Reflect.set(
                        context.rootValue,
                        'rootLeak',
                        'root mutation',
                      );
                    if (
                      context.parentValue &&
                      typeof context.parentValue === 'object'
                    )
                      Reflect.set(
                        context.parentValue,
                        'parentLeak',
                        'parent mutation',
                      );
                    Reflect.set(context.context, 'marker', 'context mutation');
                  },
                },
              },
            },
          },
        },
      },
      data: { box: { source: { n: 1 } } },
      context: { marker: 'clean' },
      operations: [{ path: '/box/source/n', value: 2 }],
    },
    {
      name: 'settled-dependent-chain',
      schema: {
        type: 'object',
        properties: {
          a: number,
          d1: { ...number, controls: { derived: '../a + 1' } },
          d2: {
            ...number,
            controls: {
              derived: '../d1 - ../a',
              injectTo: (value: unknown) => ({ '/seen': value }),
            },
          },
          seen: number,
        },
      },
      data: { a: 1 },
      operations: [{ path: '/a', value: 10 }],
    },
    {
      name: 'co-snapshot-injection',
      schema: {
        type: 'object',
        properties: {
          left: {
            ...number,
            controls: {
              injectTo: (value: unknown) =>
                value === 1 ? { '/mark': 'left' } : undefined,
            },
          },
          right: {
            ...number,
            controls: {
              injectTo(value: unknown, context: HandlerContext) {
                if (value === 1 && isRecord(context.rootValue))
                  return {
                    '/mark': 'right',
                    '/receipt': context.rootValue.mark,
                  };
                return undefined;
              },
            },
          },
          mark: string,
          receipt: string,
        },
      },
      data: { left: 0, right: 0, mark: 'held' },
      operations: [{ path: '', merge: true, value: { left: 1, right: 1 } }],
    },
    ...[undefined, 60].map((limit) => ({
      name:
        limit === undefined
          ? 'reaction-created-array-lineage'
          : 'bounded-reaction-array-lineage',
      schema: {
        type: 'object',
        properties: {
          arr: {
            type: 'array',
            items: {
              ...number,
              controls: {
                injectTo: (value: unknown) =>
                  typeof value === 'number'
                    ? {
                        '/arr': Array.from(
                          { length: Math.min(value + 2, limit ?? Infinity) },
                          (_, index) => index,
                        ),
                      }
                    : undefined,
              },
            },
          },
        },
      },
      data: { arr: [] },
      operations: [{ path: '/arr', value: [0] }],
    })),
    {
      name: 'transient-default-retirement',
      schema: {
        type: 'object',
        properties: {
          go: {
            ...string,
            controls: {
              injectTo: (value: unknown) =>
                value === 'tmp' ? { '/go': 'end' } : undefined,
            },
          },
          tmp: {
            ...string,
            controls: { active: '../go === "tmp" || ../go === "next"' },
          },
        },
        allOf: [
          {
            controls: { active: './go === "tmp"' },
            properties: { tmp: { ...string, default: 'X' } },
          },
          {
            controls: { active: './go === "next"' },
            properties: { tmp: { ...string, default: 'Y' } },
          },
        ],
      },
      data: { go: 'start' },
      operations: [
        { path: '/go', value: 'tmp' },
        { path: '/go', value: 'next' },
      ],
    },
  ];
}
