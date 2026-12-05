import type { AuthoredSchema } from '../../../../types/jsonSchema';
import { createFlatSchema } from './createFlatSchema';
import { createFlatValue } from './createFlatValue';

/** Nonzero scalar defaults make both a missing fill and a caller write observable. */
const scalarDefault: AuthoredSchema = { type: 'number', default: 1 };

/** Supplied recursive inputs admit absolute paths through depth 512 in the engine model. */
const suppliedRecursiveDepth = 512;

/** Named default scale workloads in table order. */
export const defaultScenarios = [
  'flat',
  'chain',
  'shared-gate',
  'container',
  'cycle',
  'array-length',
  'deep',
  'automatic-off',
  'leaf-write',
] as const;

/** A scenario name shared by the table and the instrumented engine. */
export type DefaultScenario = (typeof defaultScenarios)[number];

/** Load input and required output for one scale cell. */
interface DefaultScenarioInput {
  /** Authored form with the requested number of default-bearing fields. */
  schema: AuthoredSchema;
  /** Public output once the chosen operation settles. */
  expected: unknown;
}

/**
 * Construct the load schema and final value for a table cell.
 * @param scenario - Workload whose width or depth grows
 * @param size - Positive number of scalar defaults in the growing part
 * @returns A workload, or undefined when the requested depth exceeds admission
 */
export function createDefaultScenario(
  scenario: DefaultScenario,
  size: number,
): DefaultScenarioInput | undefined {
  switch (scenario) {
    case 'flat':
    case 'automatic-off':
    case 'leaf-write':
      return {
        schema: createFlatSchema(size, scalarDefault),
        expected:
          scenario === 'automatic-off'
            ? {}
            : {
                ...createFlatValue(size, 1),
                ...(scenario === 'leaf-write' && { v0: 2 }),
              },
      };
    case 'chain':
    case 'cycle':
      return {
        schema: {
          type: 'object',
          properties: Object.fromEntries(
            Array.from(
              { length: size },
              (_, index): [string, AuthoredSchema] => {
                const left = (index + size - 1) % size;
                const right = (index + 1) % size;
                const active =
                  scenario === 'cycle'
                    ? `../v${left} !== 2 && ../v${right} !== 2`
                    : index === 0
                      ? undefined
                      : `../v${left} === 1`;
                return [
                  `v${index}`,
                  { ...scalarDefault, ...(active && { controls: { active } }) },
                ];
              },
            ),
          ),
        },
        expected: createFlatValue(size, 1),
      };
    case 'shared-gate':
      return {
        schema: createFlatSchema(
          size,
          { ...scalarDefault, controls: { active: '../gate === 1' } },
          { gate: scalarDefault },
        ),
        expected: { gate: 1, ...createFlatValue(size, 1) },
      };
    case 'container':
      return {
        schema: {
          type: 'object',
          properties: {
            box: { ...createFlatSchema(size, scalarDefault), default: {} },
          },
        },
        expected: { box: createFlatValue(size, 1) },
      };
    case 'array-length':
      return {
        schema: {
          type: 'object',
          properties: {
            list: {
              type: 'array',
              items: { type: 'object', properties: { value: scalarDefault } },
              default: Array.from({ length: size }, () => ({})),
            },
          },
        },
        expected: { list: Array.from({ length: size }, () => ({ value: 1 })) },
      };
    case 'deep': {
      if (size > suppliedRecursiveDepth) return undefined;
      const branch: AuthoredSchema = {
        type: 'object',
        properties: { value: scalarDefault, next: { $ref: '#/$defs/branch' } },
      };
      let seed = {};
      let expected: { value: number; next?: unknown } = { value: 1 };
      for (let depth = 1; depth < size; depth++) {
        seed = { next: seed };
        expected = { value: 1, next: expected };
      }
      return {
        schema: { ...branch, $defs: { branch }, default: seed },
        expected,
      };
    }
  }
}
