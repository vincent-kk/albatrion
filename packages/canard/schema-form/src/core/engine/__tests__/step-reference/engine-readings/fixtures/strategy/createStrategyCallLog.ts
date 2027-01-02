import { clone } from '@winglet/common-utils/object';

import type { StrategyHandlerCall } from './types';

/**
 * Record the arguments sent to authored handlers during a strategy history.
 * @returns A wrapper preserving handler results and a boundary-scoped log reader.
 */
export function createStrategyCallLog() {
  const calls: StrategyHandlerCall[] = [];
  return {
    capture(handler: (value: unknown) => Readonly<Record<string, unknown>>) {
      return (value: unknown, context: Omit<StrategyHandlerCall, 'value'>) => {
        const { dataPath, schemaPath, parentValue, rootValue } = context;
        calls.push(
          clone({ dataPath, schemaPath, value, parentValue, rootValue }),
        );
        return handler(value);
      };
    },
    take() {
      return calls.splice(0);
    },
  };
}
