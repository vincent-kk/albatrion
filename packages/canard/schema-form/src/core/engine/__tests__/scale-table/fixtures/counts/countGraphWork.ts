// Installed by Vitest before the scale table loads its source engine.
import { vi } from 'vitest';

import { measurement } from './counts';

vi.mock(
  '../../../../settle/solve/utils/graph/equationDependencies/indexEquationReads/registerEquationReads',
  async (importOriginal) => {
    const actual = await importOriginal<{
      registerEquationReads: (...args: unknown[]) => void;
    }>();
    const registerEquationReads: typeof actual.registerEquationReads = (
      ...args
    ) => {
      if (measurement.current) measurement.current.dependencyRegistrations++;
      actual.registerEquationReads(...args);
    };
    return { ...actual, registerEquationReads };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/equationDependencies/collectWriterReaders',
  async (importOriginal) => {
    const actual = await importOriginal<{
      collectWriterReaders: (...args: unknown[]) => void;
    }>();
    const collectWriterReaders: typeof actual.collectWriterReaders = (
      ...args
    ) => {
      if (measurement.current) measurement.current.dependencyWriterLookups++;
      actual.collectWriterReaders(...args);
    };
    return { ...actual, collectWriterReaders };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/collectEquations',
  async (importOriginal) => {
    const actual = await importOriginal<{
      collectEquations: (...args: unknown[]) => readonly unknown[];
    }>();
    const collectEquations: typeof actual.collectEquations = (...args) => {
      const equations = actual.collectEquations(...args);
      if (measurement.current)
        measurement.current.equationsEnumerated += equations.length;
      return equations;
    };
    return { ...actual, collectEquations };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/relations/patchWriterRows',
  async (importOriginal) => {
    const actual = await importOriginal<
      {
        patchWriterRows: (
          previous: { readonly readers: readonly (readonly number[])[] } | undefined,
          equations: readonly unknown[],
          ...args: unknown[]
        ) => { edges: readonly (readonly number[])[]; readers: readonly (readonly number[])[] };
      }
    >();
    const patchWriterRows: typeof actual.patchWriterRows = (
      previous,
      equations,
      ...args
    ) => {
      const counts = measurement.current;
      if (!counts) return actual.patchWriterRows(previous, equations, ...args);
      counts.graphRowsVisited += equations.length;
      if (!previous) return actual.patchWriterRows(previous, equations, ...args);
      const readers = observeRows(previous.readers);
      const observed = new Proxy(previous, {
        get(target, key, receiver) {
          return key === 'readers' ? readers : Reflect.get(target, key, receiver);
        },
      });
      const result = actual.patchWriterRows(observed, equations, ...args);
      return result.readers === readers ? { ...result, readers: previous.readers } : result;
    };
    return { ...actual, patchWriterRows };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/relations/patchLayoutComponents',
  async (importOriginal) => {
    const actual = await importOriginal<
      {
        patchLayoutComponents: (
          previous: { readonly edges: readonly (readonly number[])[] } | undefined,
          equations: readonly unknown[],
          edges: readonly (readonly number[])[],
        ) => unknown;
      }
    >();
    const patchLayoutComponents: typeof actual.patchLayoutComponents = (
      previous,
      equations,
      edges,
    ) => {
      if (!measurement.current)
        return actual.patchLayoutComponents(previous, equations, edges);
      return actual.patchLayoutComponents(
        previous && {
          ...previous,
          edges: observeRows(previous.edges),
        },
        equations,
        observeRows(edges),
      );
    };
    return { ...actual, patchLayoutComponents };
  },
);

/**
 * Observe each adjacency row read during graph installation and partition repair.
 * @param rows - Original graph rows, which remain unwrapped in the installed relation
 * @returns An observation proxy for the current invocation only
 */
function observeRows(rows: readonly (readonly number[])[]) {
  return new Proxy(rows, {
    get(target, key, receiver) {
      if (measurement.current && typeof key === 'string' && /^\d+$/.test(key))
        measurement.current.graphRowsVisited++;
      return Reflect.get(target, key, receiver);
    },
  });
}
