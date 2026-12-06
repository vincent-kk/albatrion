import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Pass objects to authored formula, injection and departure handlers.
 * @param path - Live host address for callback-bearing fields
 * @param pick - Replay-local bounded sampler
 * @returns Fields with context-backed formulas and synchronous authored handlers
 */
export function createBorrowCallbackPart(path: string, pick: BorrowChoice): BorrowPart {
  // MODEL Derivation uses expression text; failureOrder.test.ts supplies callable functions in @ context.
  // MODEL Reactions and surface.onInactive.test.ts pass emitted values and authored context to handlers.
  return {
    schema: { type: 'object', properties: {
      source: { type: 'object', properties: { n: { type: 'number' } }, controls: {
        injectTo: (input, context) => {
          const n = input && typeof input === 'object' ? Reflect.get(input, 'n') : undefined;
          return { '../target': typeof n === 'number' ? n + Number(context.parentValue !== null) : undefined };
        },
      } },
      target: { type: 'number' },
      formula: { type: 'number', controls: { derived: '@.measure(../source)' } },
      enabled: { type: 'boolean' },
      exiting: { type: 'object', properties: { n: { type: 'number' } }, controls: { active: '../enabled' } },
    } },
    value: { source: { n: pick(9) }, enabled: true, exiting: { n: 2 } },
    features: ['authored object callbacks', 'sibling formulas', 'injections', 'onInactive', 'validator'],
    actions: [() => [
      { kind: 'write', path: path + '/source', value: { n: 10 + pick(9) } },
      { kind: 'write', path: path + '/enabled', value: true },
      { kind: 'onInactive', path: path + '/exiting', resolver: (value, settings) => {
        const n = value && typeof value === 'object' ? Reflect.get(value, 'n') : undefined;
        return { n: Number(n ?? 0) + Number(settings.parentValue !== null) };
      } },
      { kind: 'write', path: path + '/enabled', value: false },
      { kind: 'write', path: path + '/enabled', value: true },
      { kind: 'validate' },
    ]],
  };
}
