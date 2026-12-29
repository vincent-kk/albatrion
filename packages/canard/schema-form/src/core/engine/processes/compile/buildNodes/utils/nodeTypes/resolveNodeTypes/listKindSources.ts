import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { AnalysisContext } from '../../../../types/analysis';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import type { KindReader } from './createKindReader';

/** A declaration of a slot and the kinds it gives the slot; undefined for one that gives none. */
interface KindSource {
  /** The declaration of the slot, or a conditional piece of one that has no kinds. */
  readonly declaration: PropertyDeclaration;
  /** Its kinds, in order. */
  readonly allowed: readonly SchemaTypeName[] | undefined;
}

/**
 * List what gives a slot its kinds: each declaration of the slot, and in place of one without kinds every piece of it with
 * a condition of its own that has some, at any depth. The pieces of a declaration with kinds only narrow them.
 * @param context - The fragments, which tell what holds a piece.
 * @param declarations - Every contribution to the slot, each holder before its pieces.
 * @param readKinds - Kinds one declaration states or implies without its conditional pieces.
 * @returns The sources in the order of the declarations.
 */
export function listKindSources(
  { fragments }: Pick<AnalysisContext, 'fragments'>,
  declarations: readonly PropertyDeclaration[],
  readKinds: KindReader['readKinds'],
): readonly KindSource[] {
  const settled = new Set<number>();
  return declarations.flatMap((declaration) => {
    const { fragmentId, gates, role } = declaration;
    if (role !== DECLARATION_ROLE_DECLARATION) {
      const holder = fragments[fragments[fragmentId].parentId!];
      if (settled.has(holder.id)) settled.add(fragmentId);
      if (settled.has(holder.id) || gates.length === holder.gates.length) return [];
    }
    const allowed = readKinds(declaration);
    if (allowed?.length) settled.add(fragmentId);
    else if (role !== DECLARATION_ROLE_DECLARATION) return [];
    return [{ declaration, allowed }];
  });
}
