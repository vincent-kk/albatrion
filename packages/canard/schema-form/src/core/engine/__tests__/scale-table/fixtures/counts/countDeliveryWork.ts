// Installed by Vitest before the scale table mounts its source forms.
import { vi } from 'vitest';

import { measurement } from './counts';

vi.mock(
  '../../../../processes/calculate/processes/reflect/utils/events/queueValueEvent',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../processes/calculate/processes/reflect/utils/events/queueValueEvent')
      >();
    const queueValueEvent: typeof actual.queueValueEvent = (...args) => {
      if (measurement.current) measurement.current.deliveryQueueVisits++;
      return actual.queueValueEvent(...args);
    };
    return { ...actual, queueValueEvent };
  },
);

vi.mock('../../../../processes/dispatch/utils/chain/deliverWave', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../../processes/dispatch/utils/chain/deliverWave')
    >();
  const deliverWave: typeof actual.deliverWave = (root, pending) => {
    if (measurement.current)
      measurement.current.deliveryPendingVisits += pending.length;
    return actual.deliverWave(root, pending);
  };
  return { ...actual, deliverWave };
});

vi.mock(
  '../../../../processes/dispatch/utils/chain/utils/compareDocumentOrder',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../processes/dispatch/utils/chain/utils/compareDocumentOrder')
      >();
    const compareDocumentOrder: typeof actual.compareDocumentOrder = (
      left,
      right,
      siblingIndexes,
    ) => {
      const counts = measurement.current;
      if (!counts)
        return actual.compareDocumentOrder(left, right, siblingIndexes);
      const observed = new Proxy(siblingIndexes, {
        get(target, property) {
          if (property === 'set')
            return (...[parent, positions]: Parameters<typeof target.set>) => {
              counts.deliverySiblingVisits += positions.size;
              return target.set(parent, positions);
            };
          const value: unknown = Reflect.get(target, property, target);
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });
      return actual.compareDocumentOrder(left, right, observed);
    };
    return { ...actual, compareDocumentOrder };
  },
);
