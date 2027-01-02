import type { Kind } from './types';

/** Every kind: what an address accepts while nothing restricts its value. */
export const everyKind: readonly Kind[] = [
  'object',
  'array',
  'string',
  'number',
  'integer',
  'boolean',
  'null',
];
