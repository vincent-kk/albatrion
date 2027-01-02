import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { AnalysisContext } from '../../../../types/analysis';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import type { KindReader } from './createKindReader';

/** A declaration of a slot and the kinds it gives the slot; undefined for one that gives none. */
export interface KindSource {
  /** The declaration of the slot, or a conditional piece of one that has no kinds. */
  readonly declaration: PropertyDeclaration;
  /** Its kinds, in order. */
  readonly allowedTypes: readonly SchemaTypeName[] | undefined;
}

/**
 * List what gives a slot its kinds: each declaration of the slot, and in place of one without kinds every piece of it with
 * a condition of its own that has some, at any depth. The pieces of a declaration with kinds only narrow them, and a piece that
 * comes by several ways does so only where every holder has kinds.
 * @param context - The fragments, which tell what holds a piece (`SchemaFragment.ways`).
 * @param declarations - Every contribution to the slot.
 * @param readKinds - Kinds one declaration states or implies without its conditional pieces.
 * @returns The sources in the order of the declarations.
 */
export function listKindSources(
  { fragments }: Pick<AnalysisContext, 'fragments'>,
  declarations: readonly PropertyDeclaration[],
  readKinds: KindReader['readKinds'],
): readonly KindSource[] {
  const byFragment = new Map(
    declarations.map((declaration) => [declaration.fragmentId, declaration]),
  );
  const settled = new Map<number, boolean>();
  /** Tell whether every way to a declaration leads through one that has kinds, or it has some itself where it gives them. */
  const isSettled = (fragmentId: number): boolean => {
    const knownAnswer = settled.get(fragmentId);
    if (knownAnswer !== undefined) return knownAnswer;
    const declaration = byFragment.get(fragmentId);
    const isCovered =
      declaration !== undefined &&
      (isSource(declaration)
        ? !!readKinds(declaration)?.length
        : isHeld(declaration));
    settled.set(fragmentId, isCovered);
    return isCovered;
  };
  const isHeld = ({ fragmentId, role }: PropertyDeclaration): boolean =>
    role !== DECLARATION_ROLE_DECLARATION &&
    fragments[fragmentId].ways.every(({ holderId }) => isSettled(holderId));
  const isSource = ({ fragmentId, role }: PropertyDeclaration): boolean =>
    role === DECLARATION_ROLE_DECLARATION ||
    fragments[fragmentId].ways.some(
      ({ holderId, gates }) => gates.length > 0 && !isSettled(holderId),
    );
  return declarations.flatMap((declaration) => {
    if (!isSource(declaration)) return [];
    const allowedTypes = readKinds(declaration);
    return allowedTypes?.length || declaration.role === DECLARATION_ROLE_DECLARATION
      ? [{ declaration, allowedTypes }]
      : [];
  });
}
