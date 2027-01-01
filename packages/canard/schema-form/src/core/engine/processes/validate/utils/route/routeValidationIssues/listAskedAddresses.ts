import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import type { FieldNodeRecord } from '../../../../../structures/record';
import type { AskedAddress } from '../../verdict/judgePlaces';

/**
 * List the addresses that a validation was asked for. A virtual group stores nothing at its own: its values are at the fields it stands
 * for, which are among the nodes (`listValidationScopes`).
 * @param nodes - The nodes of the request.
 */
export const listAskedAddresses = <Self extends FieldNodeRecord<Self>>(
  nodes: readonly Self[],
): readonly AskedAddress[] =>
  nodes.map(({ path, behavior }) => ({
    path,
    isStored: behavior.type !== NODE_TYPE_VIRTUAL,
  }));
