import type { OpenAlternative } from '../../types/alternatives';
import type { BlueprintGate, GateWays } from '../../types/node';
import type { ContainerKind, Verdict } from '../../types/verdict';
import { describeGate } from '../gates/describeGate';
import { joinAsked } from './judgePlace/joinAsked';
import { judgePiece } from './judgePlace/judgePiece';

/** Annotates the maps; an argument-less `new Map()` would be `Map<any, any>`. */
type VerdictByKind = Map<ContainerKind, Verdict | undefined>;
/** The verdicts by the alternative they are about. */
type VerdictsByPlace = WeakMap<OpenAlternative, VerdictByKind>;

/** The verdicts of each blueprint, found by its joined conditions, which they name. */
const verdicts = new WeakMap<Map<string, GateWays>, VerdictsByPlace>();

/**
 * Tell what an open alternative, or a piece in one, asks to take a container: its written types allow it, so does every piece
 * that a condition chooses in it while the piece applies, and in each of its own groups at least one alternative does.
 * @param gateWays - The joined conditions of the blueprint; gains new ones.
 * @param place - The alternative or the piece. Each is judged once.
 * @param kind - The container.
 * @returns What it asks; undefined where it never takes the container.
 */
export function judgePlace(
  gateWays: Map<string, GateWays>,
  place: OpenAlternative,
  kind: ContainerKind,
): Verdict | undefined {
  const byPlace: VerdictsByPlace = verdicts.get(gateWays) ?? new WeakMap();
  verdicts.set(gateWays, byPlace);
  const known: VerdictByKind = byPlace.get(place) ?? new Map();
  byPlace.set(place, known);
  if (known.has(kind)) return known.get(kind);
  const judge = (): Verdict | undefined => {
    const { types, groups, pieces } = place;
    if (types && !types.includes(kind)) return undefined;
    const asked: BlueprintGate[] = [];
    for (const group of groups) {
      const open = group.flatMap((alternative) => {
        const inside = judgePlace(gateWays, alternative, kind);
        return inside ? [inside.askedGates] : [];
      });
      if (open.length === 0) return undefined;
      if (open.some(({ length }) => length > 0))
        asked.push(...joinAsked(gateWays, open));
    }
    for (const { gates, place: piece } of pieces) {
      const inside = judgePlace(gateWays, piece, kind);
      if (inside?.askedGates.length !== 0)
        asked.push(...judgePiece(gateWays, gates, inside?.askedGates));
    }
    return { askedGates: asked, name: JSON.stringify(asked.map(describeGate)) };
  };
  const verdict = judge();
  known.set(kind, verdict);
  return verdict;
}
