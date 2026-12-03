// Installed by Vitest before the scale table loads its source engine.
import { vi } from 'vitest';

import { measurement } from './counts';

vi.mock(
  '../../../../settle/solve/utils/graph/equationDependencies',
  async (importOriginal) => {
    const actual = await importOriginal<{
      equationDependencies: (
        equations: readonly unknown[],
        ...inputs: unknown[]
      ) => unknown;
    }>();
    const equationDependencies: typeof actual.equationDependencies = (
      equations,
      ...inputs
    ) => {
      const counts = measurement.current;
      if (!counts) return actual.equationDependencies(equations, ...inputs);
      // The general constructor uses the outer flatMap only to collect raw targets.
      let isTestingPairs = false;
      const observed = new Proxy(equations, {
        get(target, property, receiver) {
          if (property === 'map')
            return (visit: Parameters<typeof target.map>[0]) =>
              target.map((equation, index, all) => {
                isTestingPairs = true;
                try {
                  return visit(equation, index, all);
                } finally {
                  isTestingPairs = false;
                }
              });
          if (property === 'flatMap' && isTestingPairs)
            return (test: Parameters<typeof target.flatMap>[0]) =>
              target.flatMap((writer, ordinal, all) => {
                counts.dependencyPairTests++;
                return test(writer, ordinal, all);
              });
          return Reflect.get(target, property, receiver);
        },
      });
      return actual.equationDependencies(observed, ...inputs);
    };
    return { ...actual, equationDependencies };
  },
);
