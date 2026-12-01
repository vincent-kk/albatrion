import type { SchemaTypeName } from '../../../../../blueprint';
import { foldAllowedTypes } from '../../../../../utils/nodeIdentity/foldAllowedTypes';
import type { FoldProjection } from '../../../types/foldProjection';
import type { ProjectionState } from '../../../types/projectionState';
import type { prepareFieldProjection } from '../prepareFieldProjection';

/** One candidate's original storage route. */
type Projection = ReturnType<typeof prepareFieldProjection>;

/**
 * Resolve positional source ownership independently of behavior row selection.
 * @param state - The current source store.
 * @param projections - Storage routes in authored order.
 * @param chosen - Selected declaration's route when there is no positional binding.
 * @param types - Accepted types used to bind a concrete item kind fold.
 * @param isLive - Whether the address is admitted in this solution.
 * @param fold - Held input and committed binding at a multi-fold position.
 * @returns Chosen storage slot and whether to install its fold binding.
 */
export function bindProjectionSource(
  state: ProjectionState,
  projections: readonly Projection[],
  chosen: Projection,
  types: readonly SchemaTypeName[],
  isLive: boolean,
  fold?: FoldProjection,
) {
  const first = projections[0];
  if (!fold) {
    const bound =
      typeof first.name === 'number'
        ? (
            projections.find(({ bound }) =>
              state.input.sources.has(bound.slot),
            ) ?? first
          ).bound
        : chosen.bound;
    return { bound, bindsFold: true };
  }
  const held = projections.find(({ bound }) => bound.slot === fold.initialSlot);
  const kind = isLive ? foldAllowedTypes(types) : undefined;
  const matches =
    kind === undefined
      ? []
      : projections.filter(
          ({ template }) => foldAllowedTypes(template.schemaType) === kind,
        );
  const matching =
    matches.find(({ bound }) => bound === held?.bound) ??
    matches.find(({ bound }) => state.input.sources.has(bound.slot)) ??
    matches[0];
  const route =
    matching ?? held ?? projections.find(({ isLive }) => isLive) ?? first;
  return {
    bound: route.bound,
    bindsFold: matching !== undefined || fold.current !== undefined,
  };
}
