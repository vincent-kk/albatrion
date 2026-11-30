import { isArray } from '@winglet/common-utils/filter';

import { assembleArrayValue } from '../../../../behaviors';
import { getItemEntries } from '../../../../blueprint';
import type { BlueprintNode } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { ProjectedField } from '../../types/projectedField';

/**
 * Assemble projected item slots and raw extras using the shared placeholder calculation.
 * @param template - Array template with its prefix and repeated candidates
 * @param input - Raw array reconstructed from its stored positions, or a proposed array
 * @param children - Candidate item readings in position and declaration order
 * @returns Owned array before application of the host's output options
 */
export const assembleArray = (
  template: BlueprintNode,
  input: readonly ModelValue[] | undefined,
  children: readonly ProjectedField[],
): readonly ModelValue[] => {
  let count = input?.length ?? 0;
  const selected = new Map<number, ProjectedField>();
  const bound = new Set<number>();
  for (const child of children) {
    const index = child.source.path.at(-1);
    if (typeof index === 'number') bound.add(index);
    if (!child.isLive || typeof index !== 'number' || selected.has(index))
      continue;
    selected.set(index, child);
    if (child.output !== undefined) count = Math.max(count, index + 1);
  }
  const extras: ModelValue[] = [];
  const pending: [
    string,
    { blueprintNode: BlueprintNode; __outputValue__: ModelValue },
  ][] = [];
  for (let index = 0; index < count; index++) {
    const candidate = getItemEntries(template, index)[0]?.node;
    if (!candidate) extras.push(input?.[index]);
    else if (!bound.has(index))
      pending.push([
        String(index),
        { blueprintNode: candidate, __outputValue__: input?.[index] ?? null },
      ]);
  }
  const result = assembleArrayValue({
    blueprintNode: template,
    source: input,
    extras,
    __itemCount__: count,
    __childrenByName__: Object.fromEntries([
      ...pending,
      ...[...selected].map(([index, child]) => [
        String(index),
        { blueprintNode: child.template, __outputValue__: child.output },
      ]),
    ]),
  });
  if (!isArray(result))
    throw new Error(
      'Array assembly must return an array for a compatible source',
    );
  return result;
};
