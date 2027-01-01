import type {
  GateInput,
  ReadInput,
} from '../../../../../../structures/contract/types/graphInput';
import type { PlaceAnswer } from '../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import { passesGate } from '../../../../../../structures/state/utils/selections/passesGate';
import { CONDITION_ANSWER_KEY } from '../../../../constants/gateCondition';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { TemplatePlace } from '../../../../types/templatePlace';
import { bindAbsentAnswer } from './bindAbsentAnswer';
import { bindAbsentSlot } from './bindAbsentSlot';
import { bindAbsentStanding } from './bindAbsentStanding';
import { bindOutsideCondition } from './bindOutsideCondition';
import { bindTupleEnd } from './bindTupleEnd';
import { joinDecisions } from './joinDecisions';
import { readOwnPlace } from './readOwnPlace';
import { readUnlessNext } from './readUnlessNext';
import type { MetNeed, OutsideNeed } from './types/absentScope';
import type {
  Decision,
  Guard,
  ReadFact,
  ReadStanding,
  RowReader,
} from './types/rowReader';

/** Reads in a row that is not there. */
export interface AbsentRowReader extends RowReader {
  /** What the row asked its place so far, by name. */
  readonly needs: ReadonlyMap<string, MetNeed>;
  /** Ask the place of the row for something. */
  readonly meet: (need: OutsideNeed) => unknown;
  /** Read where a declaration stands that others in the row are compared by, by the occurrence that would hold it. */
  readonly readStandingAt: (occurrence: number) => ReadStanding;
  /** Read whether a condition stands as a declaration needs it. The `active` of a field around it always does. */
  readonly readGuard: (gate: GateCoordinate) => Guard;
  /** Read the same with a third answer: undefined while the condition waits for one that asks the row. */
  readonly readHeld: (gate: GateCoordinate) => Decision;
  /** Read a decision of the template of the row. */
  readonly decide: (occurrence: number) => Decision;
  /**
   * Read a condition of a declaration.
   * @param depth - How far the field that the condition is asked at lies below the row.
   */
  readonly decideCondition: (
    condition: GateInput['condition'],
    depth: number,
  ) => Decision;
}

/**
 * Create what reads inside a row that is not there, or inside a property of one that recurs. What it asks of the outside goes to
 * the place that holds it, and the row itself has nothing to read. A condition is decided apart from those it waits for, because a declaration names every one of them.
 * @param unit - The unit that uses the template.
 * @param place - Where it does.
 * @param around - Reads at that place.
 */
export function createRowReader(
  unit: CompileUnit,
  { id, position, template: { graph, sites } }: TemplatePlace,
  around: RowReader,
): AbsentRowReader {
  // The root of a row lies below its list. That of a property that recurs is the property itself.
  const aroundDepth = unit.graph.depth[id] - (position === undefined ? 1 : 0);
  const needs = new Map<string, MetNeed>();
  const note = <Given>(need: OutsideNeed, given: Given): Given => {
    needs.set(JSON.stringify(need), { need, given });
    return given;
  };
  const answersHere = unit.graph.answersAt?.get(id)?.[position ?? 0] ?? [];
  const readQuestion = (question: number): Decision =>
    note({ question }, around.readAnswer(answersHere[question]));
  const readAsked = (standing: number): ReadStanding =>
    note({ standing }, around.readStanding(answersHere[standing]));
  /** Read an argument whose climb begins where the template is used. One that names the row itself has nothing to read. */
  const readAround = (argument: ReadInput): ReadFact | undefined => {
    const read = around.readArgument(argument, aroundDepth);
    if (position === undefined || !read) return read;
    const place = readOwnPlace(unit, id, argument);
    const firstRepeated = unit.graph.prefix[id]?.length ?? 0;
    if (place === undefined || position < firstRepeated)
      return place === position ? undefined : read;
    const hasRow = around.readRow(place);
    return (
      hasRow &&
      readUnlessNext(
        read,
        place,
        hasRow,
        place > 0 ? around.readRow(place - 1) : undefined,
        bindTupleEnd(unit, id, around),
      )
    );
  };
  const readAtPlaces = new Map<string, ReadFact | undefined>();
  /** Read an argument at the place of this row, once for the row and all that lies in it. */
  const readAtPlace: RowReader['readArgument'] = (argument, depth) => {
    const isAbsolute = !('climbSteps' in argument);
    if (!isAbsolute && argument.climbSteps <= depth) return undefined;
    const asked = isAbsolute
      ? argument
      : { ...argument, climbSteps: argument.climbSteps - depth - 1 };
    const name = JSON.stringify(asked);
    if (!readAtPlaces.has(name))
      readAtPlaces.set(name, note({ argument: asked }, readAround(asked)));
    return readAtPlaces.get(name);
  };
  // An address from here ends in one of the missing rows around, where nothing is to be read, or leads past them all. No absolute
  // one names a list between them: only the root of the form tells one by its address, and no missing row is around that.
  const outer = around.outermost;
  const distance = outer ? outer.distance + aroundDepth + 1 : 0;
  let readOuter: RowReader['readArgument'] | undefined;
  const findOutermost = (): RowReader['readArgument'] =>
    outer
      ? (readOuter ??= note({ distance }, outer.find()))
      : readAtPlace;
  const readArgument: RowReader['readArgument'] = (argument, depth) =>
    findOutermost()(argument, depth + distance);
  const decideCondition: AbsentRowReader['decideCondition'] = (
    condition,
    depth,
  ) =>
    CONDITION_ANSWER_KEY in condition
      ? readQuestion(condition.answer)
      : bindOutsideCondition(condition, around.conditions, (argument) =>
          readArgument(argument, depth),
        );
  const known = new Map<number, Decision>();
  const bind = (occurrence: number): Decision => {
    const question = graph.answers?.get(occurrence);
    if (question !== undefined) return readQuestion(question);
    const joined = graph.joinedGates?.get(occurrence);
    if (joined) return joinDecisions(joined.map((list) => list.map(readHeld)));
    const bound = graph.boundGates?.get(occurrence);
    if (bound)
      return decideCondition(bound.input.condition, graph.depth[bound.host]);
    const { expression, field } = sites.get(occurrence)!;
    return decideCondition({ expression }, graph.depth[field]);
  };
  const decide = (occurrence: number): Decision => {
    const decision = known.get(occurrence) ?? bind(occurrence);
    known.set(occurrence, decision);
    return decision;
  };
  /** What is shown of a field that is there says nothing of whether it is there, so its own condition is not asked. */
  const isOfField = (gate: GateCoordinate): boolean => {
    // Another use of the same condition is one of a piece, so the use tells it and not the condition.
    const field = sites.get(gate.occurrence)?.field;
    return (
      gate.isOfField ||
      (field !== undefined && graph.ownGate[field] === gate.occurrence)
    );
  };
  const readHeld = (gate: GateCoordinate): Decision => {
    if (isOfField(gate)) return () => true;
    const decision = decide(gate.occurrence);
    return (facts) => {
      const decided = decision(facts);
      return decided === undefined ? undefined : passesGate(decided, gate);
    };
  };
  const readGuard = (gate: GateCoordinate): Guard => {
    if (isOfField(gate)) return () => true;
    const decision = decide(gate.occurrence);
    // Asked apart from `readHeld`: a guard is read for every row and piece, and by way of it each would cost a call more.
    return (facts) => {
      const decided = decision(facts);
      return decided !== undefined && passesGate(decided, gate);
    };
  };
  const slots = new Map<number, ReturnType<typeof bindAbsentSlot>>();
  const readSlot = (slot: number) => {
    const read =
      slots.get(slot) ??
      bindAbsentSlot(graph.slotReaders!.get(slot)!, readGuard, readStandingAt);
    slots.set(slot, read);
    return read;
  };
  const readStandingAt = (occurrence: number): ReadStanding => {
    const question = graph.answers?.get(occurrence);
    if (question !== undefined) return readAsked(question);
    const { slot, find } = graph.walkedStandings!.get(occurrence)!;
    const read = readSlot(slot);
    return (facts) => find(read(facts));
  };
  const answers = new Map<PlaceAnswer, Decision>();
  const standings = new Map<PlaceAnswer, ReadStanding>();
  return {
    needs,
    meet: (need) =>
      'question' in need
        ? readQuestion(need.question)
        : 'standing' in need
          ? readAsked(need.standing)
          : 'argument' in need
            ? readAtPlace(need.argument, -1)
            : need.distance === distance
              ? findOutermost()
              : undefined,
    decide,
    readStandingAt,
    readGuard,
    readHeld,
    decideCondition,
    readArgument,
    outermost: { distance, find: findOutermost },
    // A list in this row has no row yet that could stand anywhere.
    readRow: () => undefined,
    conditions: around.conditions,
    readAnswer: (answer) => {
      const decision = answers.get(answer) ?? bindAbsentAnswer(answer, readGuard);
      answers.set(answer, decision);
      return decision;
    },
    readStanding: (answer) => {
      const standing =
        standings.get(answer) ?? bindAbsentStanding(answer, readStandingAt);
      standings.set(answer, standing);
      return standing;
    },
  };
}
