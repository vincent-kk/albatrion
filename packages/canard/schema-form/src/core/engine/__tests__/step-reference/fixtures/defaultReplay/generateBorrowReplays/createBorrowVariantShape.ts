import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Compose a discriminated branch whose alternatives declare one pointer with different types.
 * @param path - Live record address of the variant
 * @param pick - Replay-local bounded sampler
 * @param alternative - Optional authored subtree below the number alternative's box
 * @returns Exclusive alternatives and operations entering, leaving and re-entering them
 */
export function createBorrowVariantShape(path: string, pick: BorrowChoice, alternative?: BorrowPart): BorrowPart {
  const tag = ['kind', 'mode', 'route'][pick(3)];
  const target = ['data', 'cell', 'payload'][pick(3)];
  const number = { properties: {
    [tag]: { const: 'n' }, [target]: { type: 'number' as const },
    ...(alternative && { box: alternative.schema }),
  } };
  const string = { properties: { [tag]: { const: 's' }, [target]: { type: 'string' as const } } };
  return {
    // MODEL Selection and facets chooses exactly one discriminated oneOf entry, including within an alternative.
    schema: {
      type: 'object', controls: { discriminator: tag },
      properties: { [tag]: { type: 'string' } },
      oneOf: pick(2) ? [number, string] : [string, number],
    },
    value: { [tag]: 's', [target]: 'initial' },
    features: ['dormant alternatives', 'alternative pointer types', ...alternative?.features ?? []],
    observePaths: alternative?.observePaths,
    placements: alternative && [...alternative.placements ?? [], { location: 'alternative', features: alternative.features }],
    actions: [() => [
      { kind: 'write', path, value: { [tag]: 'n', [target]: pick(19), ...(alternative && { box: structuredClone(alternative.value) }) } },
      ...alternative?.actions.flatMap((action) => action()) ?? [],
      { kind: 'write', path: path + '/' + tag, value: 's' },
      { kind: 'write', path: path + '/' + target, value: 'text' + pick(19) },
      { kind: 'write', path: path + '/' + tag, value: 'n' },
      { kind: 'write', path: path + '/' + target, value: 20 + pick(19) },
    ]],
  };
}
