import type { BlueprintExpression } from '../../../../blueprint';
import type { InstanceId } from '../../../types/address';
import type { InjectAttachment, SolvedView } from '../../../types/solvedState';
import type { ProjectedField } from '../../types/projectedField';
import { readSelectedControl } from '../selection/readSelectedControl';

type Reset = SolvedView['resetInteraction'][number];

/** Injection recipe without an occurrence's version-specific context. */
interface InjectRecipe extends Omit<InjectAttachment, 'context' | 'handler'> {
  readonly authored: unknown;
  readonly expression: BlueprintExpression | undefined;
}

/** Reset recipe whose reporting declaration is resolved at observation. */
interface ResetRecipe extends Omit<Reset, 'context' | 'reportingDeclaration'> {
  readonly facet: number;
}

/** Ordered control recipes retained independently of the solved input and root output. */
export interface AttachmentRecipes {
  readonly instance: InstanceId;
  readonly facets: ProjectedField['facets'];
  readonly expressions: ReadonlyMap<string, BlueprintExpression>;
  readonly path: ProjectedField['source']['path'];
  readonly injects?: readonly InjectRecipe[];
  readonly resets?: readonly ResetRecipe[];
}

/**
 * Compare the authored and bound facts used by an attachment recipe.
 * @param before - Facet of the eligible predecessor
 * @param next - Facet selected for the current version
 * @returns Whether the second facet supplies identical ordered inputs.
 */
function sameFacet(
  before: ProjectedField['facets'][number],
  next: ProjectedField['facets'][number],
): boolean {
  return before === next || (before.id === next.id && before.schema === next.schema &&
    before.schemaPath === next.schemaPath && before.scope === next.scope &&
    before.controlHost === next.controlHost && before.order.length === next.order.length &&
    before.order.every((part, index) => part === next.order[index]));
}

/**
 * Read ordered recipes using exactly the selected field facets.
 * @param field - Field with selected declarations at a concrete position
 * @param instance - Current field lifetime
 * @param expressions - Compiled handlers from the current blueprint
 * @param previous - Recipe at the corresponding predecessor position
 * @returns Shared recipe when the selection is unchanged, otherwise the new attachments
 */
export function collectAttachments(
  field: ProjectedField,
  instance: InstanceId,
  expressions: ReadonlyMap<string, BlueprintExpression>,
  previous?: AttachmentRecipes,
): AttachmentRecipes | undefined {
  const { facets, source: { path } } = field;
  if (previous?.instance === instance && previous.expressions === expressions &&
    previous.facets.length === facets.length &&
    previous.path.length === path.length &&
    facets.every((facet, index) => sameFacet(previous.facets[index], facet)) &&
    path.every((token, index) => token === previous.path[index]))
    return previous;
  let injects: InjectRecipe[] | undefined;
  let resets: ResetRecipe[] | undefined;
  let arrayPositions: number[] | undefined;
  for (const [facet, declaration] of facets.entries()) {
    const injection = readSelectedControl([declaration], 'injectTo');
    if (injection) {
      const { schemaPath, value: authored } = injection;
      const expression = expressions.get(schemaPath);
      if (typeof authored === 'function' || (typeof authored === 'string' && expression))
        (injects ??= []).push({
          rule: { instance, declaration: schemaPath, schemaPath },
          order: declaration.order,
          preorder: declaration.id,
          arrayPositions: (arrayPositions ??= path.filter((name) => typeof name === 'number')),
          authored,
          expression,
        });
    }
    const reset = readSelectedControl([declaration], 'resetInteraction');
    if (reset) {
      const { schemaPath, value } = reset;
      const predicate = typeof value === 'boolean' ? value : expressions.get(schemaPath);
      if (predicate !== undefined)
        (resets ??= []).push({
          rule: { instance, declaration: schemaPath, schemaPath },
          predicate,
          facet,
          ...(declaration.controlHost !== undefined && { host: declaration.controlHost }),
        });
    }
  }
  return injects || resets ? { instance, facets, expressions, path, injects, resets } : undefined;
}
