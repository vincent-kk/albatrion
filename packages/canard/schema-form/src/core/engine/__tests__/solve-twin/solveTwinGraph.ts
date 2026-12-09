// Loaded by vite.config.ts into the unit project when SCHEMA_FORM_SOLVE_TWIN is set; the query
// SOLVE_TWIN_QUERY on a module id decides that the module belongs to the twin graph.
import type { Plugin } from 'vite';

/** Query that marks a module of the twin graph; no `vi.mock` registered for the plain id matches it. */
export const SOLVE_TWIN_QUERY = 'solve-twin';

/**
 * Give every package source module reached from a twin module its own twin instance, so that the
 * cold Solve runs on module state and module mocks that no test and no earlier Solve touched.
 * @param sourceRoot - Absolute directory whose modules are duplicated; anything outside it is shared
 * @returns A Vite plugin that resolves imports of twin modules to twin modules
 */
export function solveTwinGraph(sourceRoot: string): Plugin {
  const suffix = `?${SOLVE_TWIN_QUERY}`;
  return {
    name: 'schema-form-solve-twin-graph',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer?.endsWith(suffix)) return null;
      const resolved = await this.resolve(
        source,
        importer.slice(0, -suffix.length),
        { ...options, skipSelf: true },
      );
      if (
        !resolved ||
        resolved.external ||
        resolved.id.includes('?') ||
        !resolved.id.startsWith(sourceRoot)
      )
        return resolved;
      return { ...resolved, id: `${resolved.id}${suffix}` };
    },
  };
}
