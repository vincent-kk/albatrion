import {
  type BlueprintGate,
  type OpenAlternative,
  describeGate,
} from '../../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../../types/analysis';
import type { Verdict } from '../../../../../types/verdict';
import { joinAsked } from './judgePlace/joinAsked';
import { judgePiece } from './judgePlace/judgePiece';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type VerdictByKind = Map<string, Verdict | undefined>;

/**
 * Tell what an open alternative, or a piece in one, asks to take a container: its written types allow it, so does every piece
 * that a condition chooses in it while the piece applies, and in each of its own groups at least one alternative does.
 * @param context - Keeps the joined conditions and the verdicts; gains new ones.
 * @param place - The alternative or the piece.
 * @param kind - `object` or `array`.
 * @returns What it asks; undefined where it never takes the container.
 */
export function judgePlace(
  context: Pick<AnalysisContext, 'gateWays' | 'verdicts'>,
  place: OpenAlternative,
  kind: 'object' | 'array',
): Verdict | undefined {
  const { gateWays, verdicts } = context;
  const known: VerdictByKind = verdicts.get(place) ?? new Map();
  verdicts.set(place, known);
  if (known.has(kind)) return known.get(kind);
  const judge = (): Verdict | undefined => {
    const { types, groups, pieces } = place;
    if (types && !types.includes(kind)) return undefined;
    const asked: BlueprintGate[] = [];
    for (const group of groups) {
      const open = group.flatMap((alternative) => {
        const inside = judgePlace(context, alternative, kind);
        return inside ? [inside.asked] : [];
      });
      if (open.length === 0) return undefined;
      if (open.some(({ length }) => length > 0))
        asked.push(...joinAsked(gateWays, open));
    }
    for (const piece of pieces) {
      const inside = judgePlace(context, piece, kind);
      if (inside?.asked.length !== 0)
        asked.push(...judgePiece(gateWays, piece.gates, inside?.asked));
    }
    return { asked, name: JSON.stringify(asked.map(describeGate)) };
  };
  const verdict = judge();
  known.set(kind, verdict);
  return verdict;
}
