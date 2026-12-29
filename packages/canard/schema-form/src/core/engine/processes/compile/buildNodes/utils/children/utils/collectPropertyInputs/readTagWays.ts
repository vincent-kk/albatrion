import { joinGates } from '../../../../../../../structures/blueprint';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { BlueprintGate } from '../../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../../types/analysis';

/** A way to a declaration of the owner on which a tag chooses it by the value of one of its properties. */
interface LiftedWay {
  /** The conditions before the tag. */
  readonly gates: readonly BlueprintGate[];
  /** The host of the tag states the property itself. */
  readonly isTagStated: boolean;
}

/** What the tags in the conditions of a declaration mean for the property they read. */
interface TagWays {
  /** The conditions under which the declaration gives the property; undefined where impossible tags leave no way. */
  readonly gates?: readonly BlueprintGate[];
  /** The ways on which the values of a tag are admitted before the tag is decided. */
  readonly lifted: readonly LiftedWay[];
}

/**
 * Read what the tags among the conditions of a declaration mean for one of its properties. A tag that reads the property cannot
 * wait for itself, so its values are admitted while the conditions before it hold.
 * @param context - Numbers joined conditions.
 * @param schemaPath - The authored address of the property.
 * @param name - The property.
 * @param gates - The conditions of the declaration, as its own host sees them.
 */
export function readTagWays(
  context: AnalysisContext,
  schemaPath: string,
  name: string,
  gates: readonly BlueprintGate[],
): TagWays {
  const passed: BlueprintGate[] = [];
  const lifted: LiftedWay[] = [];
  for (const [index, gate] of gates.entries()) {
    if (gate.hostEdges.length > 0) passed.push(gate);
    else if (gate.kind === 'ways') {
      const ways = gate.condition.lists.map((list) =>
        readTagWays(context, schemaPath, name, list),
      );
      lifted.push(
        ...ways.flatMap((way) =>
          way.lifted.map((each) => ({
            ...each,
            gates: [...passed, ...each.gates],
          })),
        ),
      );
      const open = ways.flatMap((way) => (way.gates ? [way.gates] : []));
      if (open.length === 0) return { lifted };
      if (open.length === ways.length) passed.push(gate);
      else passed.push(...joinGates(context.gateWays, schemaPath, open));
    } else if (
      gate.kind === CONTROL_KEY.discriminator &&
      gate.condition.propertyName === name
    ) {
      if (gate.condition.isKindUnreachable) return { lifted };
      const isTagStated = gate.condition.isTagStated === true;
      return {
        gates: [...passed, ...gates.slice(index)],
        lifted: [...lifted, { gates: passed.slice(), isTagStated }],
      };
    } else passed.push(gate);
  }
  return { gates: passed, lifted };
}
