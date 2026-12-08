import type { BorrowChoice, BorrowFeature, BorrowPart } from './composition';
import { createBorrowArrayActions } from './createBorrowArrayActions';

/**
 * Draw flag readers over compound, defaulted, derived, masked and indexed outputs.
 * @param path - Live address of the flag host
 * @param pick - Stream selecting readers, controls, input values and edits
 * @returns A record whose live edits update flag dependencies
 */
export function createBorrowFlagReaders(path: string, pick: BorrowChoice): BorrowPart {
  const controls = ['visible', 'readOnly', 'disabled', 'active'] as const;
  const control = () => controls[pick(controls.length)];
  const amount = 1 + pick(7);
  const name = 'list';
  const nextItem = () => ({ flag: pick(2) === 0, text: 'text' + pick(9) });
  const initial = Array.from({ length: pick(5) }, nextItem);
  const ordinal = pick(Math.max(1, initial.length));
  const array = createBorrowArrayActions(path + '/' + name, initial.length, nextItem, pick);
  const suppliers: [string, BorrowFeature, string][] = [
    ['box', 'whole output conditions', '(../box)?.n > 1'],
    ['parked', 'inactive input conditions', '../parked === undefined'],
    ['filled', 'default input conditions', '../filled > 0'],
    ['derived', 'derived input conditions', '../derived > 2'],
    ['indexed', 'indexed conditions', '../list/' + ordinal + '/flag === true'],
  ];
  const readers = Array.from({ length: 3 + pick(3) }, () => suppliers.splice(pick(suppliers.length), 1)[0]);
  const properties = Object.fromEntries(readers.map(([source, , expression]) => [
    source + 'View', { type: 'string' as const, controls: { [control()]: expression } },
  ]));
  return {
    schema: { type: 'object', properties: {
      enabled: { type: 'boolean' },
      parked: { type: 'number', controls: { active: '../enabled' } },
      filled: { type: 'number', default: amount },
      factor: { type: 'number' },
      derived: { type: 'number', controls: { derived: '../factor * 2' } },
      box: { type: 'object', properties: { n: { type: 'number' } } },
      list: { type: 'array', items: { type: 'object', properties: {
        flag: { type: 'boolean' },
        text: { type: 'string', controls: { [control()]: '../flag' } },
      } } },
      ...properties,
    } },
    value: {
      enabled: true, parked: amount, factor: 1, box: { n: 1 }, list: initial,
      ...Object.fromEntries(readers.map(([source]) => [source + 'View', source])),
    },
    features: ['item relative conditions', ...readers.map(([, feature]) => feature)],
    observePaths: [...Object.keys(properties), ...[0, 1, 2, 3].map(index => 'list/' + index + '/text')].map(key => path + '/' + key),
    actions: [
      array.edit, array.move, array.clear,
      () => [{ kind: 'write', path: path + '/box', value: { n: 2 + pick(9) } }],
      () => [{ kind: 'write', path: path + '/enabled', value: pick(2) === 0 }],
      () => [{ kind: 'write', path: path + '/filled', value: pick(4) }],
      () => [{ kind: 'write', path: path + '/factor', value: pick(6) }],
    ],
    resetState: array.reset,
  };
}
