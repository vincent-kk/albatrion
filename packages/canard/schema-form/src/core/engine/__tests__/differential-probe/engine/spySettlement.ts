import { vi } from 'vitest';

import * as injection from '../../../processes/settle/processes/propagation/react/utils/runInjectLayer/invokeFixedHandler';
import { formatReactionPath } from '../../../processes/settle/structures/state/utils/address/formatReactionPath';
import * as equations from '../../../processes/settle/processes/propagation/utils/equations/evaluate';

/** Observe declaration evaluations and handler invocations during the native operation. */
export function spySettlement() {
  const evaluations = new Map<string, number>();
  const handlers = new Map<string, number>();
  const record = (table: Map<string, number>, name: string) => {
    table.set(name, (table.get(name) ?? 0) + 1);
  };
  const evaluate = equations.evaluate;
  const invoke = injection.invokeFixedHandler;
  const rule = vi.spyOn(equations, 'evaluate').mockImplementation((...args) => {
    const [form, id, , graph, coordinate] = args;
    const declaration = graph.equationDeclarations?.get(coordinate)?.(form, id);
    if (!form.manual && declaration)
      record(evaluations, declaration.schemaPath);
    return evaluate(...args);
  });
  const inject = vi.spyOn(injection, 'invokeFixedHandler').mockImplementation((...args) => {
    const [, request, declaration] = args;
    record(handlers, formatReactionPath(request.path));
    record(evaluations, declaration.declaration.schemaPath);
    return invoke(...args);
  });
  return {
    begin() {
      evaluations.clear();
      handlers.clear();
    },
    read() {
      return {
        evaluations: Object.fromEntries(evaluations),
        handlers: Object.fromEntries(handlers),
      };
    },
    restore() {
      rule.mockRestore();
      inject.mockRestore();
    },
  };
}
