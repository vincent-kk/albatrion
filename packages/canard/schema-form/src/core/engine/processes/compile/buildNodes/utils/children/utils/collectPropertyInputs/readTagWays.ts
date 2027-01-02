import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import {
  type BlueprintGate,
  type GateWays,
  joinGates,
} from '../../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../../types/analysis';
import { joinLifted } from './readTagWays/joinLifted';

/** Ways to a declaration of the owner on which a tag chooses it by the value of one of its properties. */
export interface LiftedWays {
  /** The conditions before the tag, one of several lists where several ways lead to a tag. */
  readonly gates: readonly BlueprintGate[];
  /** The host of the tag states the property itself. */
  readonly isTagStated: boolean;
}

/** What the tags in the conditions of a declaration mean for the property they read. */
interface TagWays {
  /** The conditions under which the declaration gives the property; undefined where impossible tags leave no way. */
  readonly gates?: readonly BlueprintGate[];
  /** The ways on which the values of a tag are admitted before the tag is decided; those of stated tags are joined, and so are the others. */
  readonly liftedWays: readonly LiftedWays[];
}

/** What was read of joined conditions for one property. */
type TagsByCondition = Map<GateWays, readonly TagWays[]>;

/**
 * Read what the tags among the conditions of a declaration mean for one of its properties. A tag that reads the property cannot
 * wait for itself, so its values are admitted while the conditions before it hold.
 * @param context - Numbers joined conditions.
 * @param schemaPath - The authored address of the property.
 * @param name - The property.
 * @param gates - The conditions of the declaration, as its own host sees them.
 * @param known - What was read for the same property, once there is any; gains the conditions met. Several ways can lead through
 *   one condition.
 */
export function readTagWays(
  context: Pick<AnalysisContext, 'gateWays'>,
  schemaPath: string,
  name: string,
  gates: readonly BlueprintGate[],
  known?: TagsByCondition,
): TagWays {
  if (!gates.some((gate) => readsProperty(gate, name)))
    return { gates, liftedWays: EMPTY_ARRAY };
  const passed: BlueprintGate[] = [];
  const lifted: LiftedWays[] = [];
  let read = known;
  const join = () => joinLifted(context, schemaPath, lifted);
  for (const [index, gate] of gates.entries()) {
    // What an open branch asks stands behind the tag and holds for its children, whatever the tag is.
    if (gate.hostEdges.length > 0 || gate.isAssumed) passed.push(gate);
    else if (gate.kind === 'ways') {
      const { condition } = gate;
      const tags: TagsByCondition = read ?? new Map();
      read = tags;
      const ways =
        tags.get(condition) ??
        condition.lists.map((list) =>
          readTagWays(context, schemaPath, name, list, tags),
        );
      tags.set(condition, ways);
      for (const way of ways)
        for (const each of way.liftedWays)
          lifted.push({
            ...each,
            gates: [...passed, ...each.gates, ...listAssumed(gates, index)],
          });
      const open = ways.flatMap((way) => (way.gates ? [way.gates] : []));
      if (open.length === 0) return { liftedWays: join() };
      if (open.length === ways.length) passed.push(gate);
      else passed.push(...joinGates(context.gateWays, schemaPath, open));
    } else if (
      gate.kind === CONTROL_KEY.discriminator &&
      gate.condition.propertyName === name
    ) {
      if (gate.condition.isKindUnreachable) return { liftedWays: join() };
      const isTagStated = gate.condition.isTagStated === true;
      lifted.push({
        gates: [...passed, ...listAssumed(gates, index)],
        isTagStated,
      });
      return { gates: [...passed, ...gates.slice(index)], liftedWays: join() };
    } else passed.push(gate);
  }
  return { gates: passed, liftedWays: join() };
}

/** Tell whether a condition is or can hold a tag that reads the property. */
const readsProperty = (gate: BlueprintGate, name: string): boolean =>
  gate.hostEdges.length === 0 &&
  !gate.isAssumed &&
  (gate.kind === 'ways' ||
    (gate.kind === CONTROL_KEY.discriminator &&
      gate.condition.propertyName === name));

/** List what open branches ask behind a condition. */
const listAssumed = (
  gates: readonly BlueprintGate[],
  index: number,
): readonly BlueprintGate[] =>
  gates.slice(index + 1).filter(({ isAssumed }) => isAssumed);
