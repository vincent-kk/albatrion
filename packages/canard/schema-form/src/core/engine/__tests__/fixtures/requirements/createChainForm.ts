import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';

/**
 * The declaration kind a chain is made of.
 * - `gate`: `g<k>` is active while `g<k-1>` has a value; every value is loaded.
 * - `default`: `d<k>` takes the default `'v'` from a root fragment active while `d<k-1>` is `'v'`; `d0` has the default.
 * - `derived`: `f<k>` is derived as `f<k-1> + 1`.
 * - `mixed`: `p<k>` (default `'v'`) is active while `q<k-1>` has a value, and `q<k>` is derived from `p<k>`.
 */
export type ChainKind = 'gate' | 'default' | 'derived' | 'mixed';

/** A chain form: the schema, its load, the path of the last link and the value the last link settles to. */
export interface ChainForm {
  schema: AuthoredSchema;
  load: Record<string, unknown>;
  /** The JSON Pointer of the last link. */
  last: string;
  /** The value of the last link once the load settles. */
  settled: unknown;
}

/**
 * Build a chain of `length` dependent steps. Properties are authored in reverse dependency order (the last link
 * first), so no authored order happens to match the dependency order.
 * @param kind - The declaration kind of every link
 * @param length - The number of dependent steps, at least 1
 * @returns The chain form
 */
export const createChainForm = (kind: ChainKind, length: number): ChainForm => {
  const links = Array.from(
    { length: length + 1 },
    (_, index) => length - index,
  );
  if (kind === 'gate')
    return {
      schema: objectOf(
        links.map((link) => [
          `g${link}`,
          link === 0
            ? { type: 'string' }
            : {
                type: 'string',
                controls: { active: `../g${link - 1} !== undefined` },
              },
        ]),
      ),
      load: Object.fromEntries(links.map((link) => [`g${link}`, 'v'])),
      last: `/g${length}`,
      settled: 'v',
    };
  if (kind === 'default')
    return {
      schema: {
        ...objectOf(
          links.map((link) => [
            `d${link}`,
            link === 0 ? { type: 'string', default: 'v' } : { type: 'string' },
          ]),
        ),
        allOf: links
          .filter((link) => link > 0)
          .map((key) => ({
            controls: { active: `./d${key - 1} === 'v'` },
            properties: { [`d${key}`]: { default: 'v' } },
          })),
      },
      load: {},
      last: `/d${length}`,
      settled: 'v',
    };
  if (kind === 'derived')
    return {
      schema: objectOf(
        links.map((link) => [
          `f${link}`,
          link === 0
            ? { type: 'number' }
            : { type: 'number', controls: { derived: `../f${link - 1} + 1` } },
        ]),
      ),
      load: { f0: 1 },
      last: `/f${length}`,
      settled: 1 + length,
    };
  return {
    schema: objectOf([
      ...links
        .filter((link) => link > 0)
        .flatMap((key): [string, AuthoredSchema][] => [
          [`q${key}`, { type: 'string', controls: { derived: `../p${key}` } }],
          [
            `p${key}`,
            {
              type: 'string',
              default: 'v',
              controls: { active: `../q${key - 1} !== undefined` },
            },
          ],
        ]),
      ['q0', { type: 'string' }],
    ]),
    load: { q0: 'x' },
    last: `/q${length}`,
    settled: 'v',
  };
};

/** An object schema with the given properties in the given order. */
const objectOf = (
  entries: readonly [string, AuthoredSchema][],
): AuthoredSchema => ({
  type: 'object',
  properties: Object.fromEntries(entries),
});
