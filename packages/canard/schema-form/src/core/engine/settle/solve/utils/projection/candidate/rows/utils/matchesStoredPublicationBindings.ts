import type { BoundDeclaration } from '../../../../../types/boundDeclaration';
import type { DeclarationBinding } from '../../../../selection/declarationBinding';
import { readDeclarationBinding } from '../../../../selection/declarationBinding';
import { sameCandidateDeclaration } from '../sameCandidateDeclaration';

/**
 * Compare the stored witness of every declaration routed to one occurrence.
 * @param previous - Explicit bindings retained by the selected predecessor
 * @param current - Current declarations in authored order
 * @returns Whether their authored identity, frames and synthetic references agree.
 */
export function matchesStoredPublicationBindings(
  previous: readonly DeclarationBinding[],
  current: readonly BoundDeclaration[],
): boolean {
  return previous.length === current.length && previous.every((before, ordinal) => {
    const declaration = current[ordinal];
    const next = readDeclarationBinding(declaration);
    return 'authored' in before
      ? 'authored' in next && before.authored === next.authored && sameCandidateDeclaration(before, declaration)
      : before === next;
  });
}
