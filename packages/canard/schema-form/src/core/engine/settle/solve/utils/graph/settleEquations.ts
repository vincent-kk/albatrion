import { readExpressionIndex } from '../selection/readExpressionIndex';
import type { ChargeIdentity, ChargeLedger } from '../../../types/budget';
import type { SolveInput } from '../../../types/solve';
import { WorkingCertificates } from './settleLayout/registers/WorkingCertificates';
import type { EquationFact } from '../../types/equationFact';
import type { LayoutEquationResult } from '../../types/equationResult';
import type { DerivedResult } from '../../types/derivedResult';
import type { CompletedLoop } from '../../types/layoutLoops';
import type { LoopCharge } from '../../types/loopCharge';
import type { RecursiveAdmission } from '../../types/recursiveDemand';
import type { TupleEvaluation } from '../../types/tupleEvaluation';
import { compareDeclarations } from '../selection/compareDeclarations';
import { growArrayLayout } from './growArrayLayout';
import { growRecursiveLayout } from './growRecursiveLayout';
import { settleLayout } from './settleLayout';
import { openLayoutRelation } from './settleLayout/relations/openLayoutRelation';
import { LayoutRegisters } from './settleLayout/registers/LayoutRegisters';
import type { LayoutSchedule } from './settleLayout/registers/layoutSchedule';

/** The blueprint proves these tables cannot receive any writes. */
const NO_GATE_REGISTERS = new LayoutRegisters<boolean | undefined>();
const NO_FORMULA_REGISTERS = new LayoutRegisters<DerivedResult>();

/**
 * Solve discovered layouts from fixed sources and invocation-local loop registers.
 * @param input - Fixed blueprint, source store and operation context
 * @param reverseIndependent - Alternative dependency-compatible component traversal
 * @returns Complete solution or last diagnostic, with charges preserved across discovery
 */
export const settleEquations = (
  input: SolveInput,
  reverseIndependent: boolean,
): LayoutEquationResult => {
  const expressions = readExpressionIndex(input.blueprint);
  const arrayPositions = new Map<string, number>();
  const recursivePositions = new Map<string, RecursiveAdmission>();
  const recursiveLedger: ChargeLedger<ChargeIdentity> = {
    lineage: new Map(),
    volumes: new Map(),
    layer: input.budgetLayer ?? 0,
    readLineage: (instance) =>
      typeof instance === 'number'
        ? input.spentLineage?.get(instance)
        : undefined,
    readVolume: (origin) => input.originVolumes?.get(origin),
  };
  const expansions = new Map<string, number>();
  const budget = new Map<string, LoopCharge>();
  const tupleEvaluations = new Map<string, TupleEvaluation>();
  const outcomes = new Map<string, EquationFact>();
  const { hasDerive, isBranchless } = input.blueprint.capabilities;
  const hasEquations = hasDerive || !isBranchless;
  const layoutRelation = openLayoutRelation(
    hasEquations ? input.canonicalBindings?.owner : undefined,
  );
  const working = hasDerive ? new WorkingCertificates(layoutRelation.held) : undefined;
  let previouslyHeld = new Set<number>();
  let previous: readonly CompletedLoop[] = [];
  /** Release graph evidence containing changes from an uncommitted diagnostic layout. */
  const abandon = (result: LayoutEquationResult): LayoutEquationResult => {
    working?.undo();
    layoutRelation.current = undefined;
    layoutRelation.held = undefined;
    return result;
  };
  for (;;) {
    const completed: CompletedLoop[] = [];
    const schedule: LayoutSchedule | undefined = working
      ? {
          previouslyHeld,
          completed: working,
          completedHeld: new Set(),
        }
      : undefined;
    const next = settleLayout(
      {
        input,
        expressions,
        arrayPositions,
        recursivePositions,
        decisions: hasEquations
          ? new LayoutRegisters<boolean | undefined>()
          : NO_GATE_REGISTERS,
        computed: hasEquations
          ? new LayoutRegisters<DerivedResult>()
          : NO_FORMULA_REGISTERS,
        tupleEvaluations,
        layoutRelation,
        layoutSchedule: schedule,
      },
      budget,
      reverseIndependent,
      { previous, completed },
    );
    previous = completed;
    if (schedule) previouslyHeld = schedule.completedHeld;
    for (const fact of next.outcomes)
      outcomes.set(
        JSON.stringify([fact.pointer, fact.declaration, fact.target]),
        fact,
      );
    const { root, computed, edges, trimmed, exhausted, defaultGraph } = next;
    const result: LayoutEquationResult = {
      root,
      computed,
      edges,
      trimmed,
      exhausted,
      defaultGraph,
      get equations() { return defaultGraph.equations; },
      outcomes: [...outcomes.values()].sort((left, right) =>
        compareDeclarations(
          left.reportingDeclaration,
          right.reportingDeclaration,
        ),
      ),
      demands: recursivePositions,
      budgetLayer: recursiveLedger.layer,
    };
    if (result.exhausted.length > 0) return abandon(result);
    const growth = growArrayLayout(result.root, arrayPositions, expansions);
    if (growth.exhausted)
      return abandon({ ...result, arrayFailure: growth.exhausted });
    if (growth.changed) continue;
    const recursion = growRecursiveLayout(
      input,
      result.root,
      recursivePositions,
      recursiveLedger,
    );
    if (recursion.exhausted)
      return abandon({ ...result, lineageFailure: recursion.exhausted });
    if (!recursion.changed) {
      layoutRelation.held = working?.commit();
      return result;
    }
  }
};
