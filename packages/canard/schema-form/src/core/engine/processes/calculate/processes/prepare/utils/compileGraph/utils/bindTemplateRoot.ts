import { describeGate } from '../../../../../../../structures/blueprint';
import type {
  BoundDeclaration,
  ContributionInput,
  EdgeInput,
} from '../../../../../structures/contract/types/graphInput';
import { nameContribution } from '../../../../../structures/contract/utils/declarations/nameContribution';
import type { CompileUnit } from '../../../types/compileUnit';
import type {
  PlaceQuestion,
  RootSite,
  SharedCondition,
  TemplateOrder,
  TemplateRequest,
} from '../../../types/templatePlace';
import { createQuestions } from './bindTemplateRoot/utils/createQuestions';
import { createRootBinder } from './bindTemplateRoot/utils/createRootBinder';
import { isDecidedByFields } from './bindTemplateRoot/utils/isDecidedByFields';
import { listImpliedConditions } from './bindTemplateRoot/utils/listImpliedConditions';
import { listRootSites } from './bindTemplateRoot/utils/listRootSites';
import { orderRoots } from './bindTemplateRoot/utils/orderRoots';
import { readBindingDeclaration } from './readBindingDeclaration';

/** The root of a template in its own terms, with what every place that uses it has to answer. */
interface BoundTemplate {
  /** The edges of the root. The conditions around the template are answers of the place in them and in all below. */
  readonly owners: readonly EdgeInput[];
  readonly questions: readonly PlaceQuestion[];
  /** What the place decides for the questions (`TemplatePlace.shared`). */
  readonly shared: readonly SharedCondition[];
  readonly rootOrder: TemplateOrder;
  readonly sites: readonly RootSite[];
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
  const rootSites = listRootSites(unit, request, isRegion);
  const { sites, groups, fixedRelations } = rootSites;
  const asked = createQuestions(listImpliedConditions(unit, request));
  const { questions, shared } = asked;
  const { gateWays } = candidates[0].authored.blueprint;
  const bind = createRootBinder(asked, gateWays, isRegion);
  const bindings = candidates.map(
    ({ contributions }) =>
      new Map(
        contributions
          .map((contribution) => [nameContribution(contribution), contribution] as const)
          // The order of the declarations at one place tells nothing about the others.
          .sort(([left], [right]) => (left < right ? -1 : 1))
          .map(([, contribution]) => [contribution, bind(contribution)] as const),
      ),
  );
  const rootOrder = orderRoots(rootSites, asked);
  return {
    owners: candidates.map((edge, index) => edge.rebind(bindings[index])),
    questions,
    shared,
    rootOrder,
    sites,
    key: JSON.stringify([
      name,
      candidates.map((edge, index) => [
        edge.kind,
        readBindingDeclaration(edge),
        edge.firstIndex,
        describeBindings(bindings[index]),
        listLayout(edge),
      ]),
      sites.map(({ address }) => address),
      questions.map(
        (question) =>
          !question.standing && [
            isDecidedByFields(question),
            question.isImplied === true,
          ],
      ),
      groups,
      rootOrder.isCounted,
      fixedRelations,
    ]),
  };
}

/** Describe the declarations of an edge, their conditions and what leads from one to another. */
function describeBindings(
  bindings: ReadonlyMap<ContributionInput, BoundDeclaration>,
): readonly unknown[] {
  const names = new Map(
    [...bindings.keys()].map((contribution) => [
      contribution.id,
      nameContribution(contribution),
    ]),
  );
  return [...bindings].map(([contribution, { gates, ways }]) => [
    names.get(contribution.id),
    gates.map(describeGate),
    ways.map((way) => [
      way.standing ? undefined : names.get(way.holderId),
      way.isTarget === true,
      way.standing ? undefined : way.place,
      way.gates.map(describeGate),
    ]),
  ]);
}

/** List the declarations of an edge in the order in which they lay out the fields. */
const listLayout = (edge: EdgeInput): readonly string[] =>
  edge.contributions
    .slice()
    .sort((left, right) => edge.readLayoutPlace(left) - edge.readLayoutPlace(right))
    .map(nameContribution);
