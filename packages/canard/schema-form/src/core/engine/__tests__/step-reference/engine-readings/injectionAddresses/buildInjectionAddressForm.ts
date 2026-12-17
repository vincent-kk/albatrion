import type { JSONSchema } from '@/schema-form/types';

const leaf = { type: 'string' } satisfies JSONSchema;

/**
 * Supply each plausible target with its own value before firing one handler.
 * @param sourcePath - Absolute path of the source to arm.
 * @param address - Authored address the handler returns.
 * @returns The shared form, starting data, caller write and injection value.
 */
export function buildInjectionAddressForm(sourcePath: string, address: string) {
  const replacement =
    address === ''
      ? { mark: 'written' }
      : address === '../x'
        ? { y: 'written' }
        : 'written';
  const injectTo = (value: unknown) =>
    value !== null &&
    typeof value === 'object' &&
    'armed' in value &&
    value.armed === true
      ? { [address]: replacement }
      : undefined;
  const source = {
    type: 'object',
    properties: { armed: { type: 'boolean' }, mark: leaf, x: leaf, '@': leaf },
  } satisfies JSONSchema;
  const target = {
    type: 'object',
    properties: { y: leaf, '@': leaf, '*': leaf },
  } satisfies JSONSchema;
  const isNested = sourcePath === '/rows/1/source';
  const schema = {
    type: 'object',
    properties: {
      mark: leaf,
      source: isNested ? source : { ...source, controls: { injectTo } },
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            source: isNested ? { ...source, controls: { injectTo } } : source,
            x: target,
          },
        },
      },
      x: target,
      up: leaf,
      a: {
        type: 'object',
        properties: {
          b: leaf,
          '.': { type: 'object', properties: { b: leaf } },
        },
      },
      'a/b': leaf,
      object: { type: 'object', properties: { '1': leaf } },
      values: { type: 'array', items: leaf },
    },
  } satisfies JSONSchema;
  const idle = { armed: false, mark: 'idle', x: 'child', '@': 'source-at' };
  const initial = {
    mark: 'root',
    source: idle,
    rows: [
      { source: idle, x: { y: 'first row' } },
      { source: idle, x: { y: 'second row' } },
    ],
    x: { y: 'nested leaf', '@': 'at leaf', '*': 'star leaf' },
    up: 'above',
    a: { b: 'ordinary', '.': { b: 'dot member' } },
    'a/b': 'slash member',
    object: { '1': 'numeric member' },
    values: ['first', 'second'],
  };
  const caller = { ...idle, armed: true };
  return { schema, initial, caller, replacement };
}
