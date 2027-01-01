import {
  type ContainerKind,
  type FragmentWay,
  foldVerdict,
  judgePlace,
} from '../../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../../types/analysis';
import type { Admission, BroughtDeclaration } from '../../../../../types/verdict';
import { admitOutside } from './admitWays/admitOutside';
import { joinAdmissions } from './admitWays/joinAdmissions';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type AdmissionByKind = Map<string, Admission | undefined>;

/**
 * Tell under which conditions the ways to a declaration let it give the children of a container. What holds several declarations
 * is asked once, so the cost follows the ways that are written and not those through all of them.
 * @param context - Keeps the joined conditions and the admissions; gains new ones.
 * @param holders - The declarations of the node by their fragments.
 * @param declaration - One of them.
 * @param kind - The container.
 * @returns The conditions, or undefined when no way lets it.
 */
export function admitWays(
  context: Pick<
    AnalysisContext,
    'gateWays' | 'admissions' | 'fragments'
  >,
  holders: ReadonlyMap<number, BroughtDeclaration>,
  declaration: BroughtDeclaration,
  kind: ContainerKind,
): Admission | undefined {
  const { branch, gates, schemaPath, fragmentId } = declaration;
  if (!branch) return { held: gates, askedGates: [] };
  const { gateWays, admissions, fragments } = context;
  const known: AdmissionByKind = admissions.get(declaration) ?? new Map();
  admissions.set(declaration, known);
  if (known.has(kind)) return known.get(kind);
  const ways = declaration.ways ?? fragments[fragmentId].ways;
  const admitWay = (
    { holderId, gates }: FragmentWay,
    index: number,
  ): readonly Admission[] => {
    const { isHeld, chosen } = branch[index];
    if (!isHeld) return [{ held: gates, askedGates: [] }];
    const holder = holders.get(holderId);
    // A node for some kinds alone lacks what states others, which does not apply while the node does.
    if (!holder) return [];
    // What a chosen piece asks is part of what the alternative around it asks, and outside of one it bars nothing.
    const outer =
      chosen && !judgePlace(gateWays, chosen, kind)
        ? admitOutside(context, holders, holder)
        : admitWays(context, holders, holder, kind);
    return outer
      ? [{ held: [...outer.held, ...gates], askedGates: outer.askedGates }]
      : [];
  };
  const join = (each: readonly Admission[]) =>
    joinAdmissions(gateWays, schemaPath, each);
  const place = branch.find(({ opens }) => opens)?.opens;
  const verdict = place && judgePlace(gateWays, place, kind);
  const alternative = join(
    ways.flatMap((way, index) =>
      branch[index].opens ? admitWay(way, index) : [],
    ),
  );
  const admission = join([
    ...ways.flatMap((way, index) =>
      branch[index].opens ? [] : admitWay(way, index),
    ),
    ...(alternative && verdict
      ? [
          {
            held: alternative.held,
            askedGates: verdict.askedGates.length
              ? [
                  foldVerdict(gateWays, alternative.held, verdict),
                  ...alternative.askedGates,
                ]
              : alternative.askedGates,
          },
        ]
      : []),
  ]);
  known.set(kind, admission);
  return admission;
}
