import type { FieldNodeRecord } from '../../../../structures/record';
import { resolveStorageTargets } from '../../../../structures/record';

/**
 * List the records that a validation request covers with everything below them: the requested ones and the fields that a virtual group
 * among them stands for.
 * @param targets - Same-runtime occurrences, including recorded detached scopes.
 */
export const listValidationScopes = <Self extends FieldNodeRecord<Self>>(
  targets: readonly Self[],
): Self[] =>
  targets.flatMap((target) => [
    target,
    ...(resolveStorageTargets(target) ?? []).flatMap(({ node }) => node ?? []),
  ]);
