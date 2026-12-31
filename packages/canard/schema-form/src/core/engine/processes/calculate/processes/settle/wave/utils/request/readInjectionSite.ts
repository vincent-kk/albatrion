import type { CallbackSite } from '../../../../../structures/contract/types/calculator';
import type { ReactionPath } from '../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../structures/state/types/state';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import { readAtPath } from '../../../../../structures/state/utils/address/readAtPath';
import { findRoot } from '../../../../../structures/state/utils/selections/findRoot';
import { readShownSite } from './readInjectionSite/readShownSite';

/**
 * Supply the adapter with the schema and value channels of this wave.
 * @param state - The state at the start of the wave.
 * @param request - The field that runs the handler, its address and the authored address of the declaration.
 * @param output - The root output every handler of the wave reads.
 * @param isRunning - Tells whether the handler still runs. The children are listed only then, while the form is that of the wave.
 * @returns The contract site; the adapter composes the public context.
 */
export function readInjectionSite(
  state: State,
  request: {
    readonly owner: number;
    readonly path: ReactionPath;
    readonly schemaPath: string;
  },
  output: unknown,
  isRunning: () => boolean,
): CallbackSite {
  const parent = state.parent[request.owner];
  const root = findRoot(state);
  const rootSite = readShownSite(state, root, isRunning);
  const parentValue =
    parent < 0 ? null : readAtPath(output, request.path.slice(0, -1));
  return {
    path: formatPath(request.path),
    schemaPath: request.schemaPath,
    self: readShownSite(state, request.owner, isRunning),
    parent:
      parent < 0
        ? undefined
        : parent === root
          ? rootSite
          : readShownSite(state, parent, isRunning),
    injectionView: {
      parentValue,
      rootValue: output,
      root: rootSite,
      context: state.solved[state.graph.contextSlots[0][1]],
    },
  };
}
