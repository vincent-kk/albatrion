import type { AnalysisContext } from '../../../../../../types/analysis';
import type { Admission, BroughtDeclaration } from '../../../../../../types/verdict';
import { joinAdmissions } from './joinAdmissions';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type AdmissionByKind = Map<string, Admission | undefined>;

/** What the ways ask that pass no open alternative, which is the same for every container. */
const OUTSIDE = 'outside';

/**
 * Tell under which conditions the ways bring a declaration that pass no open alternative. On them a piece that takes no container
 * narrows the field, and what holds it bars nothing.
 * @param context - Keeps the joined conditions and the admissions; gains new ones.
 * @param holders - The declarations of the node by their fragments.
 * @param declaration - One of them.
 * @returns The conditions, or undefined when every way passes one.
 */
export function admitOutside(
  context: Pick<AnalysisContext, 'gateWays' | 'admissions' | 'fragments'>,
  holders: ReadonlyMap<number, BroughtDeclaration>,
  declaration: BroughtDeclaration,
): Admission | undefined {
  const { branch, gates, schemaPath, fragmentId } = declaration;
  if (!branch) return { held: gates, askedGates: [] };
  const { gateWays, admissions, fragments } = context;
  const known: AdmissionByKind = admissions.get(declaration) ?? new Map();
  admissions.set(declaration, known);
  if (known.has(OUTSIDE)) return known.get(OUTSIDE);
  const ways = declaration.ways ?? fragments[fragmentId].ways;
  const admission = joinAdmissions(
    gateWays,
    schemaPath,
    ways.flatMap(({ holderId, gates }, index): readonly Admission[] => {
      const { isHeld, opens } = branch[index];
      if (opens) return [];
      const holder = isHeld ? holders.get(holderId) : undefined;
      if (!holder) return isHeld ? [] : [{ held: gates, askedGates: [] }];
      const outer = admitOutside(context, holders, holder);
      return outer ? [{ held: [...outer.held, ...gates], askedGates: [] }] : [];
    }),
  );
  known.set(OUTSIDE, admission);
  return admission;
}
