import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Open several formerly terminal siblings with one parent write, then edit and reset beside them.
 * @param path - Address of the common box holder
 * @param pick - Replay-local bounded sampler
 * @returns Terminal boxes and a replay of opening across write, reset and load boundaries
 */
export function createBorrowOpenBoxes(path: string, pick: BorrowChoice): BorrowPart {
  const names = Array.from({ length: 2 + pick(2) }, (_, index) => 'box' + index);
  const boxes = Object.fromEntries(names.map((name) => [name, {
    type: 'object' as const, properties: { raw: { type: 'number' as const }, ready: { type: 'number' as const, default: pick(7) } },
  }]));
  const record = { type: 'object' as const, properties: { nested: { type: 'number' as const } } };
  const value = { open: false, beside: { nested: 1 }, ...Object.fromEntries(names.map((name) => [name, { raw: pick(21) }])) };
  // openingCoverageReplayScenes exercises a terminal-to-branch declaration at a load boundary.
  return {
    schema: {
      type: 'object', properties: { open: { type: 'boolean' }, beside: record, ...boxes },
      allOf: [{ controls: { active: './open === false' }, properties: Object.fromEntries(
        names.map((name) => [name, { options: { terminal: true } }]),
      ) }],
    },
    value, features: ['parent opens boxes', 'reset beside opening'],
    actions: [() => [
      { kind: 'write', path, value: { ...structuredClone(value), open: true, beside: { nested: 5 } } },
      { kind: 'write', path: path + '/' + names[pick(names.length)] + '/raw', value: -1 },
      { kind: 'reset', path: path + '/beside' },
    ]],
  };
}
