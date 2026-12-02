import type { Scenario, ScenarioEngine } from './types';

/**
 * Prepare a settled scenario sample with a fresh form for each execution.
 * @param scenario - Authored operation and initial state at its selected size
 * @param engine - Source or frozen engine used for both setup and operation
 * @param listener - Optional callback recording public event deliveries
 * @returns A one-shot operation; load includes construction and mount
 */
export function prepareScenario(
  scenario: Scenario,
  engine: ScenarioEngine,
  listener: () => void = () => {},
): () => void {
  const { schema, initialValue, context, prepare } = scenario;
  if (!prepare) return () => void engine.create(schema, initialValue, context);
  return prepare(
    engine.create(schema, initialValue, context),
    engine,
    listener,
  );
}
