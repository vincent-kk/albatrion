import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Compose two independent features into exclusive authored branches and schedule live actions.
 * @param path - Address of the controlling record
 * @param branches - Two draws at independently addressed fields
 * @param keyword - Discriminated alternative or validator-backed conditional reference
 * @param pick - Stream selecting the initial branch
 * @returns The branch record and actions that honor its current selection
 */
export function createBorrowBranchPlacement(
  path: string, branches: readonly [BorrowPart, BorrowPart], keyword: 'oneOf' | 'anyOf' | 'if', pick: BorrowChoice,
): BorrowPart {
  const initial = pick(2);
  let selected = initial;
  const properties = branches.map((part, index) => ({ [index ? 'right' : 'left']: part.schema }));
  const branch = (index: number) => ({
    [keyword === 'if' ? 'valid' : 'mode']: keyword === 'if' ? index === 0 : index ? 'right' : 'left',
    [index ? 'right' : 'left']: structuredClone(branches[index].value),
  });
  const resetState = () => { selected = initial; branches.forEach(part => part.resetState?.()); };
  const schema: BorrowPart['schema'] = keyword === 'if'
    ? {
      type: 'object', properties: { valid: { type: 'boolean' } },
      if: { properties: { valid: { const: true } } },
      then: { properties: properties[0] }, else: { properties: properties[1] },
    }
    : {
      type: 'object', controls: { discriminator: 'mode' }, properties: { mode: { type: 'string' } },
      [keyword]: properties.map((entry, index) => ({
        properties: { mode: { const: index ? 'right' : 'left' }, ...entry },
      })),
    };
  const select = (index: number) => {
    selected = index;
    branches[selected].resetState?.();
    return { kind: 'write', path, value: branch(selected) } as const;
  };
  return {
    schema, value: branch(initial),
    features: ['dormant alternatives', ...branches.flatMap(part => part.features)],
    drawn: branches.flatMap(part => part.drawn ?? []),
    placements: branches.flatMap(part => [...part.placements ?? [], { location: keyword === 'if' ? 'conditional' as const : 'alternative' as const, features: part.drawn ?? [] }]),
    get observePaths() { return branches.flatMap(part => part.observePaths ?? []); },
    actions: [
      () => [select(1 - selected)],
      ...branches.flatMap((part, index) => part.actions.map(action => (exercised?: Set<string>) => {
        if (selected === index) return action(exercised);
        if (!exercised) return [];
        return [select(index), ...action(exercised)];
      })),
    ],
    resetState,
  };
}
