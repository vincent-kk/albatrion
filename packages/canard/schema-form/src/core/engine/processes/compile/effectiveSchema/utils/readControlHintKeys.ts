import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { HINT_CONTROL_KEYS, RESERVED_SCHEMA_KEYS } from '@/schema-form/constants/reservedSchemaKeys';
import { DECLARATION_SCOPE_FRAGMENT } from '@/schema-form/core/engine/foundations/constants/declaration';

import { declaresChildren } from '../../../../foundations/utils/selection/declaresChildren';
import type { PropertyDeclaration } from '../../../../structures/blueprint';

/** Fragments accept the child control vocabulary even when the host owns the hint. */
const fragmentKeys = HINT_CONTROL_KEYS.filter((key) => RESERVED_SCHEMA_KEYS.controls[key].child);

/**
 * Select the authored controls that can contribute a public hint.
 * @param declaration - Source declaration, absent for a plain node
 * @returns Allowed hints in their stable read order
 */
export function readControlHintKeys(declaration?: PropertyDeclaration) {
  if (declaration?.scope !== DECLARATION_SCOPE_FRAGMENT) return HINT_CONTROL_KEYS;
  return typeof declaration.schema === 'object' && declaresChildren(declaration.schema)
    ? EMPTY_ARRAY
    : fragmentKeys;
}
