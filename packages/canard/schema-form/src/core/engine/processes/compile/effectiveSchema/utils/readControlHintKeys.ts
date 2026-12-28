import { HINT_CONTROL_KEYS, RESERVED_SCHEMA_KEYS } from '@/schema-form/constants/reservedSchemaKeys';
import { DECLARATION_SCOPE_FRAGMENT } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { PropertyDeclaration } from '../../../../structures/blueprint';

/** Fragments accept the child control vocabulary even when the host owns the hint. */
const fragmentKeys = HINT_CONTROL_KEYS.filter((key) => RESERVED_SCHEMA_KEYS.controls[key].child);

/**
 * Select the authored controls that can contribute a public hint.
 * @param scope - Declaration scope determined during compilation
 * @returns Allowed hints in their stable read order
 */
export function readControlHintKeys(scope: PropertyDeclaration['scope']) {
  return scope === DECLARATION_SCOPE_FRAGMENT ? fragmentKeys : HINT_CONTROL_KEYS;
}
