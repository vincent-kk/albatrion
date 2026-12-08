import type { AuthoredSchema } from '../../../../../types/jsonSchema';
import type { BorrowChoice, BorrowPart } from './composition';
import { createBorrowInactiveActions } from './createBorrowInactiveActions';

/**
 * Draw an object, array, nested record or scalar argument for the authored formula and injection.
 * @param path - Live host address for callback-bearing fields
 * @param pick - Stream selecting argument kinds and edits
 * @returns Fields with context-backed formulas and synchronous authored handlers
 */
export function createBorrowCallbackPart(path: string, pick: BorrowChoice): BorrowPart {
  const number = { type: 'number' as const };
  const kind = pick(4);
  const schema = [
    { type: 'object', properties: { n: number } },
    { type: 'array', items: number },
    { type: 'object', properties: { nested: { type: 'object', properties: { n: number } } } },
    number,
  ][kind] as AuthoredSchema;
  const input = (n: number) => [
    () => ({ n }), () => Array.from({ length: pick(5) }, (_, i) => n + i),
    () => ({ nested: { n } }), () => n,
  ][kind]();
  const argument = input(pick(9));
  const inactive = createBorrowInactiveActions(path, 'exiting', pick, true);
  // MODEL Derivation and Reactions expose a field's value to authored callbacks.
  return {
    schema: { type: 'object', properties: {
      source: { ...schema, controls: {
        injectTo: (value: unknown, context: { parentValue: unknown }) =>
          ({ '../target': typeof value === 'number' ? value : Number(context.parentValue !== null) }),
      } } as AuthoredSchema,
      target: number,
      formula: { type: 'number', controls: { derived: '@.measure(../source)' } },
      enabled: { type: 'boolean' },
      exiting: { type: 'object', properties: { n: number }, controls: { active: '../enabled' } },
    } },
    value: { source: argument, enabled: true, exiting: { n: 2 } },
    features: ['authored callbacks', 'sibling formulas', 'injections', 'onInactive'],
    actions: [() => [{ kind: 'write', path: path + '/source', value: input(10 + pick(9)) }], inactive.advance],
    resetState: inactive.reset,
  };
}
