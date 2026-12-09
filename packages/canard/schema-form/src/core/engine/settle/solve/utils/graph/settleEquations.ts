import { readExpressionIndex } from '../selection/readExpressionIndex';
import type { ChargeIdentity, ChargeLedger } from '../../../types/budget';
import type { SolveInput } from '../../../types/solve';
import type { EquationFact, EquationOccurrence } from '../../types/equationFact';
import type { LayoutEquationResult } from '../../types/equationResult';
import type { CompletedLoop } from '../../types/layoutLoops';
import type { LoopCharge } from '../../types/loopCharge';
import type { RecursiveAdmission } from '../../types/recursiveDemand';
import type { SolveJournalDraft } from '../../types/projectionState';
import type { TupleEvaluation } from '../../types/tupleEvaluation';
import { compareDeclarations } from '../selection/compareDeclarations';
import { growArrayLayout } from './growArrayLayout';
import { growRecursiveLayout } from './growRecursiveLayout';
import { settleLayout } from './settleLayout';
import { openLayoutRelation } from './settleLayout/relations/openLayoutRelation';
import { CandidateProjection } from '../projection/candidate/rows/CandidateProjection';
import { LayoutRelationJournal } from './settleLayout/relations/LayoutRelationJournal';
import { CheckpointReadings } from '../view/CheckpointReadings';
import { layoutDrafts } from '../view/layoutDrafts';
import { CheckpointRows } from '../projection/candidate/rows/CheckpointRows';

/** One outcome per occurrence and exact type target across the layouts of a Solve. */
const readOutcomeKey = ({ pointer, declaration, target }: EquationOccurrence) =>
  JSON.stringify([pointer, declaration, target]);

/** At entry to any layout no writer has reached the canonical prefix. */
const UNDECIDED = new Map<string, boolean | undefined>();
const UNCOMPUTED = new Map<string, never>();

/**
 * Solve discovered layouts from fixed sources and invocation-local loop registers.
 * @param input - Fixed blueprint, source store and operation context
 * @param reverseIndependent - Alternative dependency-compatible component traversal
 * @param journal - Receives every occurrence computed in any layout of this Solve and the targets of
 * every register changed in any of its sweeps, abandoned layouts and reverted changes included
 * @returns Complete solution or last diagnostic, with charges preserved across discovery
 */
export const settleEquations = (
  input: SolveInput,
  reverseIndependent: boolean,
  journal?: SolveJournalDraft,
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
  const relationJournal = hadCandidate ? new LayoutRelationJournal() : undefined;
  layoutRelation.journal = relationJournal;
  candidate.begin(input);
  const installedContext = layoutRelation.context;
  let allowsHeld = layoutRelation.allowsHeld === true && hadCandidate;
  let areHeld = true;
  let previouslyHeld = new Set<number>();
  let previous: readonly CompletedLoop[] = [];
  /** Restore the selected relation without retaining speculative derived certificates. */
  const restoreRelation = () => {
    relationJournal?.undo();
    layoutRelation.current = installedRelation;
    layoutRelation.allowsHeld = false;
    layoutRelation.context = installedContext;
    layoutRelation.selectedReadings = selectedReadings;
    layoutRelation.unpublishedCheckpoint = unpublishedCheckpoint;
  };
  /** Keep the selected candidate, or the first diagnostic's source skeleton. */
  const abandon = (
    result: LayoutEquationResult,
    checkpoint: CheckpointRows,
    source: LayoutEquationResult,
  ): LayoutEquationResult => {
    if (hadCandidate) restoreRelation();
    else layoutRelation.diagnosticCheckpoint = checkpoint.finish(false);
    layoutRelation.allowsHeld = false;
    layoutRelation.journal = undefined;
    layoutRelation.candidate = undefined;
    layoutDrafts.set(result, { rows: checkpoint, decisions: layoutDrafts.get(source)?.decisions });
    return result;
  };
  for (;;) {
    const completed: CompletedLoop[] = [];
    const completedHeld = new Set<number>();
    const checkpoint = new CheckpointRows(candidate.pages, journal, candidate.predecessor);
    const next = settleLayout(
      {
        input,
        expressions,
        arrayPositions,
        recursivePositions,
        decisions: UNDECIDED,
        computed: UNCOMPUTED,
        tupleEvaluations,
        layoutRelation,
        journal,
      },
      budget,
      reverseIndependent,
      { previous, completed },
      checkpoint,
      {
        allowsHeld,
        areHeld,
        previouslyHeld,
        completedHeld,
        isContextChanged: installedContext !== input.context,
      },
    );
    previous = completed;
    previouslyHeld = completedHeld;
    areHeld = false;
    allowsHeld = true;
    // A layout's withdrawals clear earlier layouts' outcomes only: several bindings of one occurrence
    // (a virtual group's members) can withdraw and report it in the same layout, and the report stays.
    for (const occurrence of next.withdrawn) outcomes.delete(readOutcomeKey(occurrence));
    for (const fact of next.outcomes) outcomes.set(readOutcomeKey(fact), fact);
    const { root, computed, edges, trimmed, exhausted, defaultGraph, withdrawn } = next;
    const decisions = layoutDrafts.get(next)?.decisions;
    const result: LayoutEquationResult = {
      root,
      withdrawn,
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
    if (result.exhausted.length > 0) return abandon(result, checkpoint, next);
    candidate.advanceLayout();
    const growth = growArrayLayout(result.root, arrayPositions, expansions, candidate);
    if (growth.exhausted)
      return abandon({ ...result, arrayFailure: growth.exhausted }, checkpoint, next);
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
      return abandon({ ...result, lineageFailure: recursion.exhausted }, checkpoint, next);
    if (recursion.changed) candidate.useDiscoveredPages(checkpoint.finish(false));
    if (!recursion.changed) {
      input.canonicalBindings?.registerProjectionUndo?.(
        restoreRelation,
        relationJournal?.hasEdits ? relationJournal.undo.bind(relationJournal) : undefined,
      );
      layoutRelation.journal = undefined;
      layoutRelation.candidate = undefined;
      layoutRelation.diagnosticCheckpoint = undefined;
      layoutRelation.allowsHeld = true;
      layoutRelation.context = input.context;
      layoutRelation.unpublishedCheckpoint = () => checkpoint.finish(false);
      layoutDrafts.set(result, {
        rows: checkpoint,
        decisions,
        selectReadings(readings) {
          layoutRelation.selectedReadings = readings;
          layoutRelation.unpublishedCheckpoint = undefined;
        },
      });
      return result;
    }
  }
};
