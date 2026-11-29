import { generateForm } from '../generateForm';
import type { Operation, Schema } from '../types';

/** Inputs for one generated claim sample. */
interface ClaimForm {
  /** Original authored schema. */
  schema: Schema;
  /** Load followed by caller actions. */
  operations: Operation[];
  /** Whether refilling a controller reprojects a saved value. */
  reloadShape?: 'admission' | 'type';
  /** Additional generated array profile. */
  features?: readonly string[];
}

/**
 * Generate mixed settlement workloads and independent witnesses of the named causes.
 * @param seed - Reproducible index controlling the schema and input values.
 * @returns One authored form and the operations to replay.
 */
export function generateClaimForm(seed: number): ClaimForm {
  if (seed >= 340) {
    const { schema, operations, features } = generateForm(seed - 40);
    return {
      schema,
      features,
      operations: operations.map(({ operation }) => operation),
    };
  }
  if (seed >= 300) {
    const reloadShape = seed % 2 === 0 ? 'admission' : 'type';
    const controller = { type: 'boolean', default: true };
    const schema =
      reloadShape === 'admission'
        ? {
            properties: {
              a: controller,
              b: { type: 'number', controls: { active: '../a !== true' } },
            },
          }
        : {
            properties: { a: controller, b: { type: ['string', 'number'] } },
            allOf: [
              {
                controls: { active: './a === true' },
                properties: { b: { type: 'number' } },
              },
            ],
          };
    return {
      schema,
      reloadShape,
      operations: [
        {
          kind: 'load',
          value: {
            a: false,
            b: reloadShape === 'admission' ? seed : String(seed),
          },
        },
        { path: '/a', value: undefined },
      ],
    };
  }
  if (seed < 180) {
    const { schema, operations, features } = generateForm(seed);
    return {
      schema,
      features,
      operations: operations.map(({ operation }) => operation),
    };
  }

  const number = seed + 1;
  /**
   * Address a generated caller write.
   * @param path - Absolute form pointer.
   * @param value - Submitted input.
   * @returns One write operation.
   */
  const set = (path: string, value: unknown): Operation => ({ path, value });
  let schema: Schema;
  let value: unknown;
  let operations: Operation[] = [];
  let mechanism: string;
  switch (seed % 6) {
    case 0:
      mechanism = 'gate fill and empty sources';
      schema = {
        properties: {
          on: { default: true },
          payload: {
            controls: {
              active: '../on === true',
              injectTo: 'v => ({ "../audit": v ?? "missing" })',
            },
          },
          audit: {},
          marked: { default: number },
          empty: { default: number + 1 },
          calc: { controls: { derived: '../audit' } },
        },
      };
      value = {
        on: false,
        payload: 'keep-' + seed,
        audit: 'keep-' + seed,
        empty: 'provided',
      };
      operations = [
        set('/marked', undefined),
        set('/empty', undefined),
        set('/calc', number),
        set('/calc', undefined),
        set('/on', undefined),
      ];
      break;
    case 1:
      mechanism = 'competing defaults and union conversion';
      schema = {
        properties: {
          p: {},
          secondary: {},
          unionValue: { type: ['string', 'number'] },
        },
        allOf: [
          { if: true, then: { properties: { p: { default: number } } } },
          { if: true, then: { properties: { p: { default: -number } } } },
          {
            if: { properties: { unionValue: { const: String(number) } } },
            then: { properties: { unionValue: { type: 'number' } } },
            else: { properties: { unionValue: { type: 'string' } } },
          },
        ],
      };
      value = { secondary: number, unionValue: String(number) };
      operations = [set('/secondary', -number)];
      break;
    case 2:
      mechanism = 'mutually dependent defaults';
      schema = {
        properties: {
          flag: { default: number },
          box: {
            properties: { selected: { default: 'A' } },
            allOf: [
              {
                controls: { active: '../flag === ' + number },
                properties: { selected: { default: 'B' } },
              },
            ],
          },
        },
        allOf: [
          {
            controls: { active: './box/selected === "A"' },
            properties: { flag: { default: -number } },
          },
        ],
      };
      value = {};
      operations = [set('/flag', -number)];
      break;
    case 3:
      mechanism = 'derived loop';
      schema = {
        properties: {
          a: { controls: { derived: '../b' } },
          b: { controls: { derived: '../a' } },
        },
      };
      value = { a: number, b: -number };
      operations = [set('', { a: 0, b: -number })];
      break;
    case 4:
      mechanism = 'overlapping writes';
      schema = {
        properties: {
          first: {
            controls: { injectTo: 'v => ({ "../box": { p: v ?? 0 } })' },
          },
          second: { controls: { injectTo: 'v => ({ "../box/p": v ?? 1 })' } },
          box: { properties: { p: {} } },
        },
      };
      value = { first: number, second: -number };
      operations = [
        {
          kind: 'batch',
          writes: [
            { path: '/first', value: number + 1 },
            { path: '/second', value: 1 },
          ],
        },
      ];
      break;
    default:
      mechanism = 'independent defaults';
      schema = {
        properties: {
          independent: { default: number },
          input: {},
          doubled: { controls: { derived: '../input * 2' } },
        },
        allOf: [
          { if: true, then: { properties: { left: { default: number } } } },
          { if: true, then: { properties: { right: { default: -number } } } },
        ],
      };
      value = { input: number };
      operations = [set('/input', -number)];
  }
  return {
    schema,
    features: [mechanism],
    operations: [{ kind: 'load', value }, ...operations],
  };
}
