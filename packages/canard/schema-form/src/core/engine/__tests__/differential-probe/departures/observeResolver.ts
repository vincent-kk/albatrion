import type { InactiveResolver } from '../../step-reference/types';
import type { DepartureCall } from '../types';

/**
 * Observe a departure invocation without changing its input or return.
 * @param resolve - Authored or registered pure resolver
 * @param calls - Invocation stream of this implementation and boundary
 * @param resolver - Identifier shared with the other implementation
 * @returns A resolver with the original result and exception behavior
 */
export function observeResolver(
  resolve: InactiveResolver,
  calls: DepartureCall[],
  resolver: string,
): InactiveResolver {
  return (value, context) => {
    calls.push({ path: context.dataPath, resolver });
    return resolve(value, context);
  };
}
