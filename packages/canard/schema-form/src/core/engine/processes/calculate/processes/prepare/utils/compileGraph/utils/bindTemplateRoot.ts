import { describeGate } from '../../../../../../../structures/blueprint';
import type {
  BoundDeclaration,
  ContributionInput,
  EdgeInput,
} from '../../../../../structures/contract/types/graphInput';
import { nameContribution } from '../../../../../structures/contract/utils/declarations/nameContribution';
import { PLACE_ANSWER } from '../../../constants/gateCondition';
import type { CompileUnit } from '../../../types/compileUnit';
import type {
  PlaceQuestion,
  RootSite,
  SharedCondition,
  TemplateOrder,
  TemplateRequest,
} from '../../../types/templatePlace';
import { createPlaceAnswers } from './bindTemplateRoot/utils/createPlaceAnswers';
import { createQuestions } from './bindTemplateRoot/utils/createQuestions';
import { isDecidedByFields } from './bindTemplateRoot/utils/isDecidedByFields';
import { listImpliedConditions } from './bindTemplateRoot/utils/listImpliedConditions';
import { listRootSites } from './bindTemplateRoot/utils/listRootSites';
import { orderRoots } from './bindTemplateRoot/utils/orderRoots';
import { relateAnswers } from './bindTemplateRoot/utils/relateAnswers';
import { readBindingDeclaration } from './readBindingDeclaration';

/** The root of a template in its own terms, with what every place that uses it has to answer. */
interface BoundTemplate {
  /** The edges of the root. The conditions around the template are answers of the place in them and in all below. */
  readonly owners: readonly EdgeInput[];
  readonly questions: readonly PlaceQuestion[];
  /** What the place decides for the questions (`TemplatePlace.shared`). */
  readonly shared: readonly SharedCondition[];
  /** Which of these answers follow from others (`CompileUnit.answersBehind`). */
  readonly answersBehind: CompileUnit['answersBehind'];
  readonly rootOrder: TemplateOrder;
  readonly sites: readonly RootSite[];
  /** By candidate, for each of its declarations the question whether it applies, or -1 where it always does. */
  readonly applies: readonly (readonly number[])[];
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
  const bind = unit.compilation.createDeclarationBinder(
    createPlaceAnswers(asked, isRegion),
  );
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
  const answersBehind = relateAnswers(unit, asked);
  const rootOrder = orderRoots(rootSites, asked);
  return {
    owners: candidates.map((edge, index) => edge.rebind(bindings[index])),
    questions,
    shared,
    answersBehind,
    rootOrder,
    sites,
    applies: candidates.map(({ contributions }, index) =>
      contributions.map((contribution) =>
        findQuestion(bindings[index].get(contribution)!),
      ),
    ),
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
      answersBehind && [...answersBehind],
      groups,
      rootOrder.isCounted,
      fixedRelations,
    ]),
  };
}

/** Find the question whether a declaration applies: that of the conditions around the template. */
const findQuestion = ({ gates }: BoundDeclaration): number =>
  gates.find(({ condition }) => condition === PLACE_ANSWER)?.answer?.index ?? -1;

/**
 * Describe the declarations of an edge and their conditions. The ways need no word: those to a declaration are written beside the
 * ones that refer to it, which are declarations of the edge with conditions of their own.
 */
const describeBindings = (
  bindings: ReadonlyMap<ContributionInput, BoundDeclaration>,
): readonly unknown[] =>
  [...bindings].map(([contribution, { gates }]) => [
    nameContribution(contribution),
    gates.map(describeGate),
  ]);

/** List the declarations of an edge in the order in which they lay out the fields. */
const listLayout = (edge: EdgeInput): readonly string[] =>
  edge.contributions
    .slice()
    .sort((left, right) => edge.readLayoutPlace(left) - edge.readLayoutPlace(right))
    .map(nameContribution);
