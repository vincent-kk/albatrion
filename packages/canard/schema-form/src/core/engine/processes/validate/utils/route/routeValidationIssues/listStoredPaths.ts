import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import type { FieldNodeRecord } from '../../../../../structures/record';

/**
 * List the addresses of some nodes in the data. A virtual group has none: its values are stored at the fields it stands for.
 * @param nodes - The nodes; those a group stands for are among them (`listValidationScopes`).
 */
export const listStoredPaths = <Self extends FieldNodeRecord<Self>>(
  nodes: readonly Self[],
): readonly string[] =>
  nodes
    .filter(({ behavior }) => behavior.type !== NODE_TYPE_VIRTUAL)
    .map(({ path }) => path);
