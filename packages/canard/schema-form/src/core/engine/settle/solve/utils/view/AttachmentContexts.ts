import type { HandlerContext } from '../../../types/solvedState';
import type { ProjectedField } from '../../types/projectedField';

/** Version-local contexts for occurrences selected by the attachment producer. */
export class AttachmentContexts {
  private readonly __rows__ = new Map<string, {
    readonly field: HandlerContext;
    readonly facets: ProjectedField['facets'];
    declarations?: Map<string, HandlerContext>;
  }>();

  /**
   * Install a field context for its selected preorder occurrence.
   * @param occurrence - Preorder coordinate in the current version
   * @param field - Exact context shared by the field and its injectors
   * @param facets - Selected declarations for the occurrence
   * @returns Nothing. The occurrence becomes eligible for attachment reads.
   */
  set(occurrence: string, field: HandlerContext, facets: ProjectedField['facets']): void {
    this.__rows__.set(occurrence, { field, facets });
  }

  /**
   * Read the reporting declaration for a reset attachment.
   * @param occurrence - Coordinate of the selected occurrence
   * @param facet - Ordinal of the declaration in the selected facets
   * @returns The facet bound in this version.
   */
  readDeclaration(occurrence: string, facet: number): ProjectedField['facets'][number] {
    const declaration = this.__rows__.get(occurrence)?.facets[facet];
    if (!declaration) throw new Error('Missing reporting declaration for an attached occurrence');
    return declaration;
  }

  /**
   * Read the context bound to this version and declaration.
   * @param occurrence - Coordinate of the selected occurrence
   * @param schemaPath - Reset declaration path when it differs from the field context
   * @returns The field context or the memoized context of the requested declaration.
   */
  get(occurrence: string, schemaPath?: string): HandlerContext {
    const row = this.__rows__.get(occurrence);
    if (!row) throw new Error('Missing context for an attached occurrence');
    if (schemaPath === undefined) return row.field;
    const declarations = row.declarations ??= new Map();
    const prior = declarations.get(schemaPath);
    if (prior) return prior;
    const bound = { ...row.field, schemaPath };
    declarations.set(schemaPath, bound);
    return bound;
  }
}
