// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { LoadProtection } from '../../../../../../types/sourceState';
import { isLoadScope } from '../../../../../../utils/loadProtection/isLoadScope';
import type { DefaultProjection } from '../../../../../types/defaultProjection';
import type { ProjectedField } from '../../../../../types/projectedField';
import { readSelectedDefault } from '../selection/readSelectedDefault';
import { captureDefaultRawSource } from './utils/captureDefaultRawSource';

/**
 * Preserve exactly the default candidates, held formulas and ancestor facts of the solved layout.
 * @param root - Completed field tree in solved layout order
 * @param load - Current load scope, when candidate fills can preserve supplied portions
 * @returns An ordered lazy-default input independent of the calculation tree
 */
export function captureDefaultProjection(
  root: ProjectedField,
  load: LoadProtection | undefined,
): DefaultProjection | undefined {
  const pending = [root];
  for (const field of pending)
    for (const child of field.children) pending.push(child);
  const captures = new Map<ProjectedField, DefaultProjection>();
  for (let index = pending.length - 1; index >= 0; index--) {
    const field = pending[index];
    const { slot, path } = field.source;
    const isVirtual = field.template.kind === 'virtual';
    const isLoading =
      !isVirtual && load !== undefined && isLoadScope(load, path);
    const hasPotentialDefault =
      !isVirtual &&
      field.declarations.some(
        (declaration) =>
          readSelectedDefault([declaration])?.value !== undefined,
      );
    const hasSelectedFormula =
      isLoading && field.derivedChoice?.value !== undefined;
    const children: DefaultProjection[] = [];
    for (const child of field.children) {
      const captured = captures.get(child);
      if (captured) children.push(captured);
    }
    const hasSelectedDefault = field.defaultChoice?.rule.value !== undefined;
    if (
      !hasPotentialDefault &&
      !hasSelectedDefault &&
      !hasSelectedFormula &&
      children.length === 0
    )
      continue;
    captures.set(field, {
      pointer: field.pointer,
      template: field.template,
      source: { slot, path },
      raw: field.raw,
      types: field.types,
      isLive: field.isLive,
      isMisfit: field.isMisfit,
      strategy: field.strategy,
      defaultChoice: field.defaultChoice,
      hasPotentialDefault,
      hasSelectedFormula,
      rawSource:
        isLoading && field.isLive && hasSelectedDefault
          ? captureDefaultRawSource(field)
          : undefined,
      children,
    });
  }
  return captures.get(root);
}
