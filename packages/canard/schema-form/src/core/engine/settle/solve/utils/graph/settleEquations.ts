import { readExpressionIndex } from '../selection/readExpressionIndex';
import type { ChargeIdentity, ChargeLedger } from '../../../types/budget';
import type { SolveInput } from '../../../types/solve';
import { StoreOverlay } from '../../../utils/sources/StoreOverlay';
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
import type { HeldComponent } from './settleLayout/registers/heldComponent';
import type { LayoutSchedule } from './settleLayout/registers/layoutSchedule';
import { CandidateProjection } from '../projection/candidate/CandidateProjection';
import { ensureProjectionRecipes } from '../projection/recipes/ensureProjectionRecipes';
import { LayoutRelationJournal } from './settleLayout/relations/LayoutRelationJournal';
import { CheckpointReadings } from '../view/CheckpointReadings';
import { layoutDrafts } from '../view/layoutDrafts';
import { CheckpointRows } from '../projection/candidate/CheckpointRows';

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
  const layoutRelation = openLayoutRelation(input.canonicalBindings?.owner);
  const selectedReadings = layoutRelation.selectedReadings;
  const unpublishedCheckpoint = layoutRelation.unpublishedCheckpoint;
  const beforeFields = input.canonicalBindings?.previous?.fields;
  const beforePages = beforeFields instanceof CheckpointReadings
    ? beforeFields.checkpoint
    : unpublishedCheckpoint?.() ?? selectedReadings?.checkpoint ?? layoutRelation.diagnosticCheckpoint;
  const candidate = new CandidateProjection(beforePages);
  layoutRelation.candidate = candidate;
  const installedRelation = layoutRelation.current;
  const hadCandidate = beforePages !== undefined;
  const journal = hadCandidate ? new LayoutRelationJournal() : undefined;
  layoutRelation.journal = journal;
  candidate.begin(input);
  const installed = layoutRelation.held ?? new Map<number, HeldComponent>();
  let held: ReadonlyMap<number, HeldComponent> = installed;
  let previouslyHeld = new Set<number>();
  let previous: readonly CompletedLoop[] = [];
  /** Restore the selected relation without retaining speculative derived certificates. */
  const restoreRelation = () => {
    journal?.undo();
    layoutRelation.current = installedRelation;
    layoutRelation.held = undefined;
    layoutRelation.selectedReadings = selectedReadings;
    layoutRelation.unpublishedCheckpoint = unpublishedCheckpoint;
  };
  /** Keep the selected candidate, or the first diagnostic's source skeleton. */
  const abandon = (result: LayoutEquationResult, checkpoint: CheckpointRows): LayoutEquationResult => {
    if (hadCandidate) restoreRelation();
    else layoutRelation.diagnosticCheckpoint = checkpoint.finish(false);
    layoutRelation.held = undefined;
    layoutRelation.journal = undefined;
    layoutRelation.candidate = undefined;
    layoutDrafts.set(result, { rows: checkpoint });
    return result;
  };
  for (;;) {
    const completed: CompletedLoop[] = [];
    const schedule: LayoutSchedule | undefined = hasDerive
      ? {
          previouslyHeld,
          completed: new StoreOverlay(held),
          completedHeld: new Set(),
        }
      : undefined;
    const startsFromInstalled = held === installed;
    const workingRegisters = hasEquations
      ? new LayoutRegisters<DerivedResult>()
      : NO_FORMULA_REGISTERS;
    if (hasEquations)
      ensureProjectionRecipes(workingRegisters, (field) => candidate.recipes.get(field));
    const checkpoint = new CheckpointRows(candidate.pages);
    const next = settleLayout(
      {
        input,
        expressions,
        arrayPositions,
        recursivePositions,
        decisions: hasEquations
          ? new LayoutRegisters<boolean | undefined>()
          : NO_GATE_REGISTERS,
        computed: workingRegisters,
        tupleEvaluations,
        layoutRelation,
        layoutSchedule: schedule,
      },
      budget,
      reverseIndependent,
      { previous, completed },
      checkpoint,
    );
    previous = completed;
    const heldHere = schedule?.completed;
    if (schedule) {
      held = schedule.completed;
      previouslyHeld = schedule.completedHeld;
    }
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
    if (result.exhausted.length > 0) return abandon(result, checkpoint);
    candidate.advanceLayout();
    const growth = growArrayLayout(result.root, arrayPositions, expansions, candidate);
    if (growth.exhausted)
      return abandon({ ...result, arrayFailure: growth.exhausted }, checkpoint);
    if (growth.changed) {
      candidate.useDiscoveredPages(checkpoint.finish(false));
      continue;
    }
    const recursion = growRecursiveLayout(
      input,
      result.root,
      recursivePositions,
      recursiveLedger,
      candidate,
    );
    if (recursion.exhausted)
      return abandon({ ...result, lineageFailure: recursion.exhausted }, checkpoint);
    if (recursion.changed) candidate.useDiscoveredPages(checkpoint.finish(false));
    if (!recursion.changed) {
      input.canonicalBindings?.registerProjectionUndo?.(
        restoreRelation,
        journal?.hasEdits ? journal.undo.bind(journal) : undefined,
      );
      layoutRelation.journal = undefined;
      layoutRelation.candidate = undefined;
      layoutRelation.diagnosticCheckpoint = undefined;
      layoutRelation.unpublishedCheckpoint = () => checkpoint.finish(false);
      layoutDrafts.set(result, {
        rows: checkpoint,
        selectReadings(readings) {
          layoutRelation.selectedReadings = readings;
          layoutRelation.unpublishedCheckpoint = undefined;
        },
      });
      if (!heldHere) return result;
      let edits = heldHere.edits;
      if (!startsFromInstalled) {
        const finalEdits = new Map<number, HeldComponent | undefined>();
        heldHere.flushThrough((key, certificate) => finalEdits.set(key, certificate));
        edits = finalEdits;
      }
      for (const [key, certificate] of edits) {
        if (installed.get(key) === certificate) continue;
        if (certificate) installed.set(key, certificate);
        else installed.delete(key);
      }
      layoutRelation.held = installed;
      return result;
    }
  }
};
