import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Bind flag readers to distinct output suppliers and a per-occurrence sibling.
 * @param path - Live address of the flag host
 * @param pick - Replay-local bounded sampler
 * @returns A record whose edits update each authored dependency
 */
export function createBorrowFlagReaders(path: string, pick: BorrowChoice): BorrowPart {
  const amount = 1 + pick(7);
  // MODEL Order of evaluation includes published objects, masked values, defaults, formulas and occurrence-relative paths.
  const properties = {
    enabled: { type: 'boolean' as const },
    parked: { type: 'number' as const, controls: { active: '../enabled' } },
    filled: { type: 'number' as const, default: amount },
    factor: { type: 'number' as const },
    derived: { type: 'number' as const, controls: { derived: '../factor * 2' } },
    box: { type: 'object' as const, properties: { n: { type: 'number' as const } } },
    list: { type: 'array' as const, items: { type: 'object' as const, properties: {
      flag: { type: 'boolean' as const },
      text: { type: 'string' as const, controls: { visible: '../flag' } },
    } } },
    boxView: { type: 'string' as const, controls: { visible: '(../box)?.n > 1' } },
    parkedView: { type: 'string' as const, controls: { readOnly: '../parked === undefined' } },
    filledView: { type: 'string' as const, controls: { disabled: '../filled > 0' } },
    derivedView: { type: 'string' as const, controls: { active: '../derived > 2' } },
    indexedView: { type: 'string' as const, controls: { visible: '../list/1/flag === true' } },
  };
  return {
    schema: { type: 'object', properties },
    value: {
      enabled: true, parked: amount, factor: 1, box: { n: 1 },
      list: [{ flag: true, text: 'a' }, { flag: false, text: 'b' }],
      boxView: 'box', parkedView: 'parked', filledView: 'filled', derivedView: 'derived', indexedView: 'indexed',
    },
    features: [
      'indexed conditions', 'item relative conditions', 'whole output conditions',
      'inactive input conditions', 'default input conditions', 'derived input conditions',
    ],
    placements: [{ location: 'item', features: ['item relative conditions'] }],
    observePaths: ['boxView', 'parkedView', 'filledView', 'derivedView', 'indexedView', 'list/0/text', 'list/1/text'].map((key) => path + '/' + key),
    actions: [() => [
      { kind: 'write', path: path + '/list/1/flag', value: true },
      { kind: 'write', path: path + '/box', value: { n: 2 + pick(9) } },
      { kind: 'write', path: path + '/enabled', value: false },
      { kind: 'write', path: path + '/filled', value: 0 },
      { kind: 'write', path: path + '/factor', value: 3 },
    ]],
  };
}
