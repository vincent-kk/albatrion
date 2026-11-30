import { vi } from 'vitest';

import * as solving from '../../solve/solve';
import * as publication from '../../publish/utils/record/publishRecordField';

/**
 * Count installed slot lookup and publication work on the actual operation path.
 * @param execute - One already-mounted public entry, with no setup in the count
 * @returns Semantic source lookups and public record visits during the entry
 */
export function countOperationVisits(execute: () => void) {
  let sourceReads = 0;
  const original = solving.solve;
  const publish = vi.spyOn(publication, 'publishRecordField');
  const measured = vi.spyOn(solving, 'solve').mockImplementation((input) =>
    original({
      ...input,
      sources: new Proxy(input.sources, {
        get(target, property) {
          if (property === 'get')
            return (slot: string) => {
              sourceReads++;
              return target.get(slot);
            };
          const conduct: unknown = Reflect.get(target, property, target);
          return typeof conduct === 'function' ? conduct.bind(target) : conduct;
        },
      }),
    }),
  );
  try {
    execute();
    return { sourceReads, recordVisits: publish.mock.calls.length };
  } finally {
    publish.mockRestore();
    measured.mockRestore();
  }
}
