import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { GateFrame } from '../../../../types/boundDeclaration';
import type { DeclarationBinding } from '../../../selection/declarationBinding';
import type { CheckpointRow } from './CheckpointRow';

/**
 * Reopen the ordered authored bindings at an occurrence in its selected version.
 * @param row - Occurrence holding authored edges and exceptional synthetic bindings
 * @returns Compact bindings in the same order as the projector
 */
export function readCheckpointBindings(row: CheckpointRow): readonly DeclarationBinding[] {
  if (row.bindings) return row.bindings;
  const { path } = row.address;
  let pointer = '';
  let gateParent: GateFrame | undefined;
  for (const token of path) {
    gateParent = { pointer, parent: gateParent };
    pointer = appendSegment(pointer, token);
  }
  const authored = row.entry?.declarations ?? row.template.declarations;
  const typeAnchor = authored.find(({ role, context, gates }) =>
    role === 'declaration' && context === 'conjunction' && gates.length === 0,
  )?.ownTypes;
  return authored.map((declaration) => ({ authored: declaration, pointer, gateParent, typeAnchor }));
}
