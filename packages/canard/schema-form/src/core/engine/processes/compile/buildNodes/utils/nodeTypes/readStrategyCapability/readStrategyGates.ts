import {
  type BlueprintGate,
  type GateWays,
  describeGate,
} from '../../../../../../structures/blueprint';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

/** What must hold for a declaration to apply, with every predicate left abstract. */
export interface StrategyGates {
  /** The predicates that must hold or fail, by their names. */
  readonly fixed: ReadonlyMap<string, boolean>;
  /** The joined conditions. Of each one the needs of one way must hold. */
  readonly joined: readonly JoinedGates[];
}

/** What the ways of one joined condition need. */
export interface JoinedGates {
  /** Equal for two that ask the same. */
  readonly name: string;
  readonly ways: readonly StrategyGates[];
}

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type WaysByHost = Map<string, readonly StrategyGates[]>;

/** One reading for each joined condition and distance, because declarations below one another name the same ones. */
const readings = new WeakMap<GateWays, WaysByHost>();

/**
 * Read the fixed polarities required for one declaration, leaving opaque predicates abstract.
 * @param gates - The authored clauses required for the declaration
 * @param around - The edges from the declaration to the host that the clauses are told from
 * @returns Gate identities and polarity, or undefined for a contradictory requirement
 */
export function readStrategyGates(
  gates: readonly BlueprintGate[],
  around: BlueprintGate['hostEdges'] = [],
): StrategyGates | undefined {
  const fixed = new Map<string, boolean>();
  const joined: JoinedGates[] = [];
  for (const gate of gates) {
    const [kind, location, negated, own, prerequisites] = describeGate(gate);
    const edges = [...around, ...own];
    if (gate.kind === 'ways') {
      const ways = readWays(gate.condition, edges);
      if (ways.length === 0) return undefined;
      joined.push({ name: JSON.stringify([location, edges]), ways });
      continue;
    }
    if (
      gate.kind === CONTROL_KEY.active &&
      typeof gate.condition === 'boolean' &&
      !prerequisites
    ) {
      if (gate.condition === negated) return undefined;
      continue;
    }
    const key = JSON.stringify([kind, location, edges, prerequisites]);
    const existing = fixed.get(key);
    if (existing === negated) return undefined;
    fixed.set(key, !negated);
  }
  return { fixed, joined };
}

/** Read what each way of a joined condition needs, without those that contradict themselves. */
function readWays(
  condition: GateWays,
  edges: BlueprintGate['hostEdges'],
): readonly StrategyGates[] {
  const byHost: WaysByHost = readings.get(condition) ?? new Map();
  readings.set(condition, byHost);
  const host = edges.join();
  const ways =
    byHost.get(host) ??
    condition.lists.flatMap((list) => readStrategyGates(list, edges) ?? []);
  byHost.set(host, ways);
  return ways;
}
