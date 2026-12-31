import type { Standing } from '../../../../../../../../foundations/utils/ranks/standing';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { TemplateOrder } from '../../../../types/templatePlace';

/**
 * Create what a unit knows of where its declarations stand before any field of it is compiled.
 * @param heads - Where the declarations at its root stand; none in the graph of the form.
 * @param rootOrder - How those stand to each other.
 */
export const createStandings = (
  heads: readonly Standing[] = [],
  rootOrder?: TemplateOrder,
): Pick<
  CompileUnit,
  | 'standings'
  | 'headCount'
  | 'order'
  | 'standingQuestions'
  | 'walkedDeclarations'
  | 'movableRoots'
  | 'givingRoots'
  | 'standingCells'
  | 'surroundingsCells'
  | 'slotCells'
> => ({
  standings: [...heads],
  headCount: heads.length,
  order: {
    groups: [...(rootOrder?.groups ?? [])],
    compiledStandings: [...(rootOrder?.compiledStandings ?? [])],
    isFixed: [...(rootOrder?.isFixed ?? [])],
    isCounted: [...(rootOrder?.isCounted ?? [])],
  },
  standingQuestions: rootOrder?.questions ?? new Map(),
  walkedDeclarations: new Map(),
  movableRoots: new Map(),
  givingRoots: new Map(),
  standingCells: new Map(),
  surroundingsCells: new Map(),
  slotCells: new Map(),
});
