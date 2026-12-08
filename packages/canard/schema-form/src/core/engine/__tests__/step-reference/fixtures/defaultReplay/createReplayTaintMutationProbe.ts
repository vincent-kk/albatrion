import type { ReplayProbe } from './types/ReplayProbe';

/** The deliberate engine leaks that must stay observable with producer taps enabled. */
export type ReplayTaintMutation = 'rank' | 'key' | 'bindings';

/**
 * Replace one exact product spelling during bundle construction.
 * @param code - Module being transformed
 * @param anchor - Required product spelling
 * @param replacement - Probe mutation to apply once
 * @returns The transformed module
 */
function replaceRequired(code: string, anchor: string, replacement: string): string {
  if (code.split(anchor).length !== 2) throw new Error('Missing or ambiguous taint mutation anchor: ' + anchor);
  return code.replace(anchor, replacement);
}

/**
 * Inject one deliberate engine-owned object into an actual external receiver.
 * @param kind - Internal object and its intended leaking receiver
 * @returns A current-bundle mutation whose state is private to this bundle
 */
export function createReplayTaintMutationProbe(kind: ReplayTaintMutation): ReplayProbe {
  return {
    capture: {},
    changesEngine: true,
    transform(code, path) {
      if (kind === 'rank' && path.endsWith('/publishRecordField.ts'))
        return replaceRequired(code, '  const ids = field.selectedDeclarationIds ?? [];',
          '  Object.defineProperty(node, "testRank", { value: field.rank, configurable: true });\n' +
          '  const ids = field.selectedDeclarationIds ?? [];');
      if (kind === 'key' && path.endsWith('/derived/evaluateDerived.ts'))
        return replaceRequired(code, 'rule.expression.evaluate(inputs)', 'rule.expression.evaluate([...inputs, key])');
      if (kind === 'bindings' && path.endsWith('/rows/CheckpointRows.ts'))
        return replaceRequired(code, 'sameBinding ? undefined : declarations.map(readDeclarationBinding),',
          'sameBinding ? undefined : (replayProbe.bindings = declarations.map(readDeclarationBinding)),');
      if (kind === 'bindings' && path.endsWith('/events/packEventPayload.ts'))
        return replaceRequired(code, 'const payload = { previous, current };',
          'const payload = { previous, current, testBindings: replayProbe.bindings };');
      return code;
    },
  };
}
