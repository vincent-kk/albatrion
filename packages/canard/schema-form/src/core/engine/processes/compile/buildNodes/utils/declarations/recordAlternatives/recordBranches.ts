import { EVIDENCE_KEY_BRANCH } from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import type {
  BranchWay,
  PropertyDeclaration,
  SchemaFragment,
} from '../../../../../../structures/blueprint';
import { ALTERNATIVE_RANKS } from '../../../../../../foundations/constants/alternativeRanks';
import type { RecordedPlaces } from './recordPlaces';

/** The ways to a declaration, undefined where none leads through an open alternative. */
type Branch = readonly BranchWay[] | undefined;

/**
 * Record on each declaration of an address what its ways mean where one of them leads through an open alternative. The conditions
 * stay with the ways, because the place of a template tells them in other words.
 * @param fragments - The fragments with their ways.
 * @param declarations - The declarations of the address; the evidence is written on them.
 * @param places - What the open alternatives and the chosen pieces say about types.
 */
export function recordBranches(
  fragments: readonly Pick<SchemaFragment, 'ways'>[],
  declarations: readonly PropertyDeclaration[],
  { opens, chosen }: RecordedPlaces,
): void {
  if (opens.size === 0) return;
  const holders = new Map(declarations.map((each) => [each.fragmentId, each]));
  const known = new Map<PropertyDeclaration, Branch>();
  const readBranch = (declaration: PropertyDeclaration): Branch => {
    if (known.has(declaration)) return known.get(declaration);
    const ways = fragments[declaration.fragmentId].ways.map(
      ({ holderId, place, gates }): BranchWay => {
        const holder = holders.get(holderId);
        if (!holder) return { isHeld: false };
        // The target of a reference has no place of its own, and what a condition chooses is no open alternative.
        const isOpen = ALTERNATIVE_RANKS.includes(place?.[0] ?? 0);
        const open = isOpen ? opens.get(declaration) : undefined;
        const piece =
          gates.length > 0 && readBranch(holder)
            ? chosen.get(declaration)
            : undefined;
        return {
          isHeld: true,
          ...(open && { opens: open }),
          ...(piece && { chosen: piece }),
        };
      },
    );
    const isInside = fragments[declaration.fragmentId].ways.some(
      ({ holderId }, way) => {
        const holder = holders.get(holderId);
        return ways[way].opens || (holder && readBranch(holder));
      },
    );
    const branch = isInside ? ways : undefined;
    known.set(declaration, branch);
    return branch;
  };
  for (const declaration of declarations) {
    const branch = readBranch(declaration);
    if (branch)
      Object.defineProperty(declaration, EVIDENCE_KEY_BRANCH, { value: branch });
  }
}
