import type { BlueprintGate } from '../../../../../../../structures/blueprint';
import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import type {
  OrderQuestion,
  PlaceQuestion,
  RootSite,
  TemplateRequest,
} from '../../../types/templatePlace';
import { createAnswerGate } from './bindTemplateRoot/utils/createAnswerGate';
import { createOwnQuestions } from './bindTemplateRoot/utils/createOwnQuestions';
import { createQuestions } from './bindTemplateRoot/utils/createQuestions';
import { describeSettings } from './bindTemplateRoot/utils/describeSettings';
import { isDecidedByFields } from './bindTemplateRoot/utils/isDecidedByFields';
import { isTagged } from './bindTemplateRoot/utils/isTagged';
import { listOrderQuestions } from './bindTemplateRoot/utils/listOrderQuestions';
import { listRootSites } from './bindTemplateRoot/utils/listRootSites';
import { readBindingDeclaration } from './readBindingDeclaration';

/** The root of a template in its own terms, with what every place that uses it has to answer. */
export interface BoundTemplate {
  /** The edges of the root. The conditions around the template are answers of the place in them and in all below. */
  readonly owners: readonly EdgeInput[];
  readonly questions: readonly PlaceQuestion[];
  readonly orderQuestions: readonly OrderQuestion[];
  readonly sites: readonly RootSite[];
  /** Equal for two places exactly when they can share the template. */
  readonly key: string;
}

/**
 * Write the root of a template in its own terms. It asks its place which of its declarations apply, whether a condition the
 * property itself states holds, and which of two declarations comes last where conditions decide that. It never learns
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
  const { gateNumbers } = unit.compilation;
  const { sites, isTied } = listRootSites(unit, request);
  const { questions, ask } = createQuestions(gateNumbers);
  const askOwn = isRegion
    ? createOwnQuestions(sites, gateNumbers, ask)
    : undefined;
  const readSettings = describeSettings(sites);
  const gatesByCandidate = candidates.map(
    () => new Map<ContributionInput, readonly BlueprintGate[]>(),
  );
  const shape = sites.map(({ ways }, index) => {
    const around = ask(ways.map(({ conditions }) => conditions));
    const { candidate, contributions } = ways.at(-1)!;
    const depth = contributions[0].authored.declaration.order.length;
    return contributions.map((contribution) => {
      const { gates: authored, order } = contribution.authored.declaration;
      const own = askOwn
        ? askOwn(contribution)
        : authored.filter(({ hostEdges }) => hostEdges.length === 0);
      const gates =
        around < 0
          ? own
          : [createAnswerGate(around, questions[around]), ...own];
      gatesByCandidate[candidate].set(contribution, gates);
      return [
        candidate,
        contribution.schemaPath,
        contribution.role,
        contribution.admissionOnly,
        [index, ...order.slice(depth)],
        readSettings(contribution),
        gates.map(({ answer, schemaPath, isNegated }) =>
          answer ? answer.index : [schemaPath, isNegated === true],
        ),
      ];
    });
  });
  const orderQuestions = listOrderQuestions(sites, isTied, questions);
  return {
    owners: candidates.map((edge, index) =>
      edge.rebind(gatesByCandidate[index]),
    ),
    questions,
    orderQuestions,
    sites,
    key: JSON.stringify([
      name,
      candidates.map((edge) => [
        edge.kind,
        readBindingDeclaration(edge),
        edge.firstIndex,
      ]),
      shape,
      questions.map(
        (question) =>
          !question.order && [
            isDecidedByFields(question),
            question.conditionLists.some((list) => list.some(isTagged)),
          ],
      ),
      orderQuestions,
    ]),
  };
}
