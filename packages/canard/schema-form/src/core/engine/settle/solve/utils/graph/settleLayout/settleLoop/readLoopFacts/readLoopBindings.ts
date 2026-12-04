import {
  PointerOperator,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { Equation } from '../../../../../types/equation';
import type { ProjectedField } from '../../../../../types/projectedField';
import { isAtOrBelow } from '../../../../selection/isAtOrBelow';
import { readSelectedOptions } from '../../../../selection/readSelectedOptions';
import { hasTrailingReadInfluence } from '../../../hasTrailingReadInfluence';
import { iterateLoopBindingFields } from './readLoopBindings/iterateLoopBindingFields';
import { selectNamedBindingChildren } from './readLoopBindings/selectNamedBindingChildren';

/**
 * Collect the bindings visible to this equation in layout order.
 * @param root - Candidate layout or canonical projection of that layout
 * @param member - Equation whose reads, targets and masks select consuming facts
 * @param trimmed - Array outputs that can hide trailing places
 * @param isBranchless - Authored routes have no conditional candidate selection
 * @returns Facts in traversal order, including projected source and visibility where relevant
 */
export function readLoopBindings(
  root: ProjectedField,
  member: Equation,
  trimmed: readonly string[],
  isBranchless: boolean,
): readonly unknown[] {
  const targets = [...member.targets];
  const reads = member.rule.reads.filter(
    (path) => readPointerSegment(path, 0) !== PointerOperator.Context,
  );
  const raw = member.kind === 'gate' ? member.rule.rawTarget : undefined;
  const children =
    isBranchless && !trimmed.includes('')
      ? selectNamedBindingChildren(root, [...targets, ...reads])
      : (root.equationChildren ?? root.children);
  const facts: unknown[] = [];
  for (const field of iterateLoopBindingFields(root, children)) {
    const { pointer, source } = field;
    const exposesSource = targets.some((target) =>
      isAtOrBelow(target, pointer),
    );
    const readsMask =
      targets.some((target) => isAtOrBelow(pointer, target)) ||
      reads.some((read) => isAtOrBelow(pointer, read));
    const readsContent = reads.some(
      (read) => read !== raw && isAtOrBelow(read, pointer),
    );
    const readsExtent =
      trimmed.length > 0 &&
      reads.some(
        (read) =>
          read !== raw && hasTrailingReadInfluence(read, pointer, trimmed),
      );
    if (!exposesSource && !readsMask && !readsContent && !readsExtent) continue;
    facts.push([
      pointer,
      source.path,
      source.slot,
      source.instance,
      source.nodeType,
      field.template.id,
      field.schemaPath,
      field.strategy,
      field.isLive,
      field.types,
      field.isClosing,
      readSelectedOptions(field.facets),
      ...(exposesSource ? [source, field.held, field.raw] : []),
      ...(readsExtent ? [field.output !== undefined] : []),
      ...(readsContent ? [field.output, field.derivedChoice?.schemaPath] : []),
    ]);
  }
  return facts;
}
