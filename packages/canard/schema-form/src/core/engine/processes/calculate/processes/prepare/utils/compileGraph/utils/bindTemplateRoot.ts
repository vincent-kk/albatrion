import type {
  BoundDeclaration,
  ContributionInput,
  EdgeInput,
} from '../../../../../structures/contract/types/graphInput';
import { readStandingBelow } from '../../../../../../../foundations/utils/ranks/readStandingBelow';
import type { CompileUnit } from '../../../types/compileUnit';
import type {
  PlaceQuestion,
  RootSite,
  RootWay,
  TemplateOrder,
  TemplateRequest,
} from '../../../types/templatePlace';
import { createAnswerGate } from './bindTemplateRoot/utils/createAnswerGate';
import { createOwnQuestions } from './bindTemplateRoot/utils/createOwnQuestions';
import { createQuestions } from './bindTemplateRoot/utils/createQuestions';
import { isDecidedByFields } from './bindTemplateRoot/utils/isDecidedByFields';
import { isOutside } from './bindTemplateRoot/utils/isOutside';
import { listImpliedConditions } from './bindTemplateRoot/utils/listImpliedConditions';
import { listRootSites } from './bindTemplateRoot/utils/listRootSites';
import { orderRoots } from './bindTemplateRoot/utils/orderRoots';
import { readRankedWay } from './bindTemplateRoot/utils/readRankedWay';
import { readBindingDeclaration } from './readBindingDeclaration';
import { readStanding } from '../../../../../structures/contract/utils/declarations/readStanding';

/** The root of a template in its own terms, with what every place that uses it has to answer. */
interface BoundTemplate {
  /** The edges of the root. The conditions around the template are answers of the place in them and in all below. */
  readonly owners: readonly EdgeInput[];
  readonly questions: readonly PlaceQuestion[];
  readonly rootOrder: TemplateOrder;
  readonly sites: readonly RootSite[];
  /** By site, the question whether it applies, or -1 where it always does. */
  readonly applies: readonly number[];
  /** Equal for two places exactly when they can share the template. */
  readonly key: string;
}

/**
 * Write the root of a template in its own terms. It asks its place which of its declarations apply, whether a condition the
 * property itself states holds, and where a declaration stands whose order conditions can change. It never learns
 * which condition gave the answer, so places under any conditions share it.
 * @param unit - The unit that uses the template.
 * @param request - What it uses the template for.
 * @param isRegion - Whether the template begins below a recursive property, whose own conditions stay with the place.
 */
export function bindTemplateRoot(
  unit: CompileUnit,
  request: TemplateRequest,
  isRegion: boolean,
): BoundTemplate {
  const { candidates, name } = request;
  const { compilation } = unit;
  const rootSites = listRootSites(unit, request);
  const { sites, groups, fixedRelations } = rootSites;
  const asked = createQuestions(listImpliedConditions(unit, request));
  const { questions, ask } = asked;
  const askOwn = isRegion ? createOwnQuestions(sites, asked) : undefined;
  const boundByCandidate = candidates.map(
    () => new Map<ContributionInput, BoundDeclaration>(),
  );
  const applies: number[] = [];
  const shape = sites.map((site, index) => {
    const around = ask(
      site.ways.map(({ conditions }) => conditions),
      site.standsFirst,
    );
    applies.push(around);
    const { candidate, contributions } = readRankedWay(site);
    const head = readStanding(compilation, contributions[0]);
    const first = readFirstWay(site).contributions;
    return contributions.map((contribution, at) => {
      const own = askOwn?.(contribution);
      const { rank, depths } = readStandingBelow(
        head,
        readStanding(compilation, contribution),
      );
      boundByCandidate[candidate].set(contribution, {
        ...(around >= 0 && {
          around: createAnswerGate(around, questions[around]),
        }),
        ...(own && { own }),
        layoutPlace: first[at] ?? contribution,
      });
      return [
        candidate,
        contribution.schemaPath,
        contribution.role,
        contribution.admissionOnly,
        contribution.isUnstatedTag === true,
        contribution.declarationContext,
        [index, ...rank],
        depths,
        around,
        contribution.gates
          .filter((gate) => !isOutside(gate))
          .map(
            (gate) =>
              own?.get(gate)?.index ?? [gate.schemaPath, gate.negated === true],
          ),
      ];
    });
  });
  const rootOrder = orderRoots(rootSites, asked);
  const layout = sites
    .map((_, index) => index)
    .sort((left, right) => {
      const one = readFirstWay(sites[left]);
      const other = readFirstWay(sites[right]);
      return (
        one.candidate - other.candidate || one.layoutPlace - other.layoutPlace
      );
    });
  return {
    owners: candidates.map((edge, index) =>
      edge.rebind(boundByCandidate[index]),
    ),
    questions,
    rootOrder,
    sites,
    applies,
    key: JSON.stringify([
      name,
      candidates.map((edge) => [
        edge.kind,
        readBindingDeclaration(edge),
        edge.firstIndex,
      ]),
      shape,
      layout,
      questions.map(
        (question) =>
          !question.standing && [
            isDecidedByFields(question),
            question.isImplied === true,
          ],
      ),
      groups.map(({ start, changing, end }) => [start, changing, end]),
      fixedRelations,
    ]),
  };
}

/** Read the way at whose place a declaration lays out its fields. All of them come from one candidate. */
const readFirstWay = ({ ways }: RootSite): RootWay =>
  ways.reduce((first, way) =>
    way.layoutPlace < first.layoutPlace ? way : first,
  );
