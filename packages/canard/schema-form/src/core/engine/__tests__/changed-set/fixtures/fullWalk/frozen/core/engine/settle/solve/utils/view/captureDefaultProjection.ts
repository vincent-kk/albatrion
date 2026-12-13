// Frozen for judge W from src/core/engine/settle/solve/utils/view/captureDefaultProjection.ts at 544b08ba1.
import type { LoadProtection } from '@/schema-form/core/engine/settle/types/sourceState';
import { isLoadScope } from '../../../utils/loadProtection/isLoadScope';
import type { DefaultProjection } from '@/schema-form/core/engine/settle/solve/types/defaultProjection';
import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';
import { readDefaultCapturePaths } from '../projection/discovery/defaultCapturePaths';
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
  const paths = readDefaultCapturePaths(root);
  if (!paths || (load === undefined && !paths.hasOrdinaryCandidate)) return undefined;
  const pending = [{ field: root, paths }];
  for (const { paths } of pending)
    for (const child of (load === undefined ? paths.defaults : paths.load) ?? []) {
      const childPaths = readDefaultCapturePaths(child);
      if (childPaths) pending.push({ field: child, paths: childPaths });
    }
  const captures = new Map<ProjectedField, DefaultProjection>();
  for (let index = pending.length - 1; index >= 0; index--) {
    const { field, paths } = pending[index];
    const { slot, path } = field.source;
    const isVirtual = field.template.kind === 'virtual';
    const isLoading =
      !isVirtual && load !== undefined && isLoadScope(load, path);
    const { hasPotentialDefault } = paths;
    const hasSelectedFormula =
      isLoading && field.derivedChoice?.value !== undefined;
    const children: DefaultProjection[] = [];
    for (const child of (load === undefined ? paths.defaults : paths.load) ?? []) {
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
