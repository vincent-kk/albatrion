import type { ReadInput } from '../../../../../../../structures/contract/types/graphInput';
import { READ_INPUT_CLIMB_STEPS_KEY } from '../../../../../../../structures/graph/constants/admission';

/**
 * Name the address a watched path leads to by its names from the root, so a path in two spellings has one name, and so has an
 * address nobody declares.
 * @param host - The address of the field that watches.
 * @param path - The path as written.
 * @returns The name. The whole form context has one that no address has, and so has a climb above the root.
 */
export function nameWatchedPath(
  host: readonly (string | number)[],
  path: ReadInput,
): string {
  if (!('steps' in path)) return 'context';
  const climb =
    READ_INPUT_CLIMB_STEPS_KEY in path ? path.climbSteps : host.length;
  const above = Math.max(climb - host.length, 0);
  const start = host.slice(0, Math.max(host.length - climb, 0));
  return above + JSON.stringify([...start, ...path.steps].map(String));
}
