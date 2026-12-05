import type { HandlerContext } from '../../../types/solvedState';
import type { ProjectedField } from '../../types/projectedField';

/** Version-local contexts for occurrences selected by the attachment producer. */
export class AttachmentContexts {
  private readonly __rows__ = new Map<string, {
    readonly field: HandlerContext;
    readonly facets: ProjectedField['facets'];
    declarations?: Map<string, HandlerContext>;
  }>();

  /** 부착과 컨텍스트 · installs the exact field context at its preorder occurrence. */
  set(occurrence: string, field: HandlerContext, facets: ProjectedField['facets']): void {
    this.__rows__.set(occurrence, { field, facets });
  }

  /** 부착과 컨텍스트 · reads the reporting declaration bound in this version. */
  readDeclaration(occurrence: string, facet: number): ProjectedField['facets'][number] {
    const declaration = this.__rows__.get(occurrence)?.facets[facet];
    if (!declaration) throw new Error('Missing reporting declaration for an attached occurrence');
    return declaration;
  }

  /** 부착과 컨텍스트 · returns a shared field context or a memoized declaration context. */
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
