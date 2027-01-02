import type { KindSource } from './listKindSources';

/**
 * List the fragments that have kinds. A piece below one narrows it and gives the field none on that way.
 * @param sources - The sources of a slot.
 */
export const listSettled = (sources: readonly KindSource[]): ReadonlySet<number> =>
  new Set(
    sources.flatMap(({ declaration, allowedTypes }) =>
      allowedTypes?.length ? [declaration.fragmentId] : [],
    ),
  );
