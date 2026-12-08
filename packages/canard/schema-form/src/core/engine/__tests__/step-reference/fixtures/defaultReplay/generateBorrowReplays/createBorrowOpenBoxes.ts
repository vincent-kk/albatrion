import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Draw terminal siblings that open and close with a parent write.
 * @param path - Address of the common box holder
 * @param pick - Stream for box count, contents and edits
 * @returns Terminal boxes and independent choices to open, close, edit or reset
 */
export function createBorrowOpenBoxes(path: string, pick: BorrowChoice): BorrowPart {
  const names = Array.from({ length: 2 + pick(2) }, (_, index) => 'box' + index);
  const boxes = Object.fromEntries(names.map((name) => [name, {
    type: 'object' as const, properties: { raw: { type: 'number' as const }, ready: { type: 'number' as const, default: pick(7) } },
  }]));
  const record = { type: 'object' as const, properties: { nested: { type: 'number' as const } } };
  const value = { open: false, beside: { nested: 1 }, ...Object.fromEntries(names.map((name) => [name, { raw: pick(21) }])) };
  let open = false;
  // openingCoverageReplayScenes exercises a terminal-to-branch declaration.
  return {
    schema: {
      type: 'object', properties: { open: { type: 'boolean' }, beside: record, ...boxes },
      allOf: [{ controls: { active: './open === false' }, properties: Object.fromEntries(
        names.map((name) => [name, { options: { terminal: true } }]),
      ) }],
    },
    value, features: ['parent opens boxes', 'reset beside opening'],
    actions: [
      () => {
        open = !open;
        return [{ kind: 'write', path, value: { ...structuredClone(value), open, beside: { nested: pick(21) } } }];
      },
      () => open ? [{ kind: 'write', path: path + '/' + names[pick(names.length)] + '/raw', value: -1 - pick(9) }] : [],
      () => [{ kind: 'reset', path: path + '/beside' }],
    ],
    resetState() { open = false; },
  };
}
