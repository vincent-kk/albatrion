import type { Operation, Schema } from './types';

/** Object initialization profile with a removable opaque extra. */
interface OpaqueObjectForm {
  /** Declarations, including a handler that proposes the extra. */
  schema: Schema;
  /** Load and caller edits that drop and restore the extra. */
  operations: { operation: Operation }[];
  /** Profile used for corpus counts. */
  features: string[];
}

/**
 * Generate a reload witness, varying which places are initially installed.
 * @param seed - Reproducible value and initial data variant.
 * @returns Generated form and its operations.
 */
export function generateOpaqueObjectForm(seed: number): OpaqueObjectForm {
  const schema = {
    type: 'object',
    properties: {
      t: {
        type: 'number',
        controls: {
          injectTo: 'v => ({ "../box": { k: 1, extra: ' + seed + ' } })',
        },
      },
      peer: { type: 'number', controls: { injectTo: 'v => ({})' } },
      box: { type: 'object', properties: { k: { type: 'number' } } },
    },
  };
  const input = [
    { t: seed, peer: 2, box: { k: 1, extra: seed } },
    { t: seed, peer: 2, box: { k: 1 } },
    { t: seed, peer: 2 },
  ][seed % 3];
  return {
    schema,
    operations: [
      { operation: { kind: 'load', value: input } },
      { operation: { path: '/box', value: { k: 1 } } },
      { operation: { path: '/t', value: seed + 1 } },
      { operation: { path: '/box', value: { k: 1 } } },
    ],
    features: ['initialized opaque object keys'],
  };
}
