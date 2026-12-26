import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';

/**
 * Install the root-level facts of a published outcome on the runtime (`Calculator.context`, `SettledOutcome.boundary`): the engine's context
 * when it is an object, the load baseline when the delivery loaded the root, and the next commit number. They belong to
 * the root, not to any lifetime's record, which is why they are a step of their own.
 * @param root - The root record; its runtime changes.
 * @param context - The engine's context at the outcome's boundary.
 * @param delivery - The publication being assembled; its load scopes are read.
 * @returns The commit number installed.
 */
export function publishRuntimeFacts<Self extends FieldNodeRecord<Self>>(root: Self, context: unknown, delivery: Publication<Self>): number {
  const runtime = root.runtime;
  if (isContextObject(context)) runtime.context = context;
  if (delivery.loadScopes.has(root)) runtime.loadBaseline = { value: root.__outputValue__ };
  const commitNumber = (runtime.commitNumber ?? 0) + 1;
  runtime.commitNumber = commitNumber;
  return commitNumber;
}

function isContextObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null;
}
