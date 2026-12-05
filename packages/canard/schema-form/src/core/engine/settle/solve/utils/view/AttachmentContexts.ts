import type { InstanceId } from '../../../types/address';
import type { FieldReading, HandlerContext } from '../../../types/solvedState';
import type { ProjectedField } from '../../types/projectedField';

/** One version's exact field context and memoized declaration contexts. */
interface ContextRow {
  readonly instance: InstanceId;
  readonly facets: ProjectedField['facets'];
  declarations?: Map<string, HandlerContext>;
}

/** Version-local contexts for occurrences selected by the attachment producer. */
export class AttachmentContexts {
  private readonly __rows__ = new Map<string, ContextRow>();
  private __readBorrowed__: ((occurrence: string) => ContextRow | undefined) | undefined;
  private __fields__: ReadonlyMap<InstanceId, FieldReading> | undefined;

  /**
   * Bind all attachment reads to the same publication as their owning fields.
   * @param fields - Current version's exact field observation map
   * @returns Nothing. Attachment contexts may now observe their owned rows.
   */
  bindFields(fields: ReadonlyMap<InstanceId, FieldReading>): void {
    this.__fields__ = fields;
  }

  /**
   * Supply current-version inputs for an occurrence forwarded by a certified run.
   * @param read - Lookup of the borrowed occurrence through current published readings
   * @returns Nothing. The first request memoizes the bound occurrence.
   */
  bindBorrowed(read: (occurrence: string) => ContextRow | undefined): void {
    this.__readBorrowed__ = read;
  }

  /**
   * Install a field context for its selected preorder occurrence.
   * @param occurrence - Preorder coordinate in the current version
   * @param instance - Owner of the context shared by the field and its injectors
   * @param facets - Selected declarations for the occurrence
   * @returns Nothing. The occurrence becomes eligible for attachment reads.
   */
  set(occurrence: string, instance: InstanceId, facets: ProjectedField['facets']): void {
    this.__rows__.set(occurrence, { instance, facets });
  }

  /**
   * Read the reporting declaration for a reset attachment.
   * @param occurrence - Coordinate of the selected occurrence
   * @param facet - Ordinal of the declaration in the selected facets
   * @returns The facet bound in this version.
   */
  readDeclaration(occurrence: string, facet: number): ProjectedField['facets'][number] {
    const declaration = this.__readRow__(occurrence)?.facets[facet];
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
    const row = this.__readRow__(occurrence);
    if (!row) throw new Error('Missing context for an attached occurrence');
    const field = this.__fields__?.get(row.instance)?.context;
    if (!field) throw new Error('Missing reading for an attached occurrence');
    if (schemaPath === undefined) return field;
    const declarations = row.declarations ??= new Map();
    const prior = declarations.get(schemaPath);
    if (prior) return prior;
    const bound = { ...field, schemaPath };
    declarations.set(schemaPath, bound);
    return bound;
  }

  /**
   * Fetch or bind the occurrence shared by its field, injectors and resets.
   * @param occurrence - Current preorder coordinate of a published attachment
   * @returns The pinned row or absence when the occurrence was withdrawn.
   */
  private __readRow__(occurrence: string) {
    const known = this.__rows__.get(occurrence);
    if (known) return known;
    const borrowed = this.__readBorrowed__?.(occurrence);
    if (borrowed) this.__rows__.set(occurrence, borrowed);
    return borrowed;
  }
}
