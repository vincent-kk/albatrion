import type { ReadDecision } from '../../types/readDecision';

/**
 * Read a condition reported by contributions with the same expression and host.
 * @param suppliers - Decisions at that host with matching inner prerequisites.
 * @param decisions - Current values at this step.
 * @param read - Optional reader of the former layout.
 * @returns The common truth value, or undefined while no contribution decides it.
 */
export function readSuppliedDecision(
  suppliers: readonly number[],
  decisions: readonly unknown[],
  read?: ReadDecision,
): unknown {
  for (const gate of suppliers) {
    const value = read ? read(gate) : decisions[gate];
    if (value !== undefined) return value;
  }
  return undefined;
}
