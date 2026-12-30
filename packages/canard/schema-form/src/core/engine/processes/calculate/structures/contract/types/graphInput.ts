/**
 * The static input of the propagation engine, built once per blueprint by `buildGraphInput`.
 * Every object is frozen and is its own identity. Member names are input vocabulary: prefix-less adjectives.
 * @module
 */
import type { InputCount } from '../../../../../foundations/utils/cache/inputMemo';
import type { Standing } from '../../../../../foundations/utils/ranks/standing';

import type { ContributionInput } from './contributionInput';
import type { GateInput } from './gateInput';
import type { HandlerOrder } from './handlerOrder';
import type { BoundDeclaration, EdgeInput, PlaceAnswers } from './layoutInput';

export type { ContributionInput } from './contributionInput';
export type { ExpressionInput, HostInput, ReadInput } from './expressionInput';
export type { FlagsInput } from './fieldFacetsInput';
export type { GateConditionInput, GateInput } from './gateInput';
export type { Kind, KindsInput } from './kindInput';
export type { BoundDeclaration, EdgeInput, LayoutInput, PlaceAnswers, ShapeInput } from './layoutInput';

/** The whole static input. */
export interface GraphInput {
  /** The root edge. */
  readonly root: EdgeInput;
  /** Counts the inputs of the forms compiled from it. */
  readonly inputs: InputCount;
  /**
   * Compare two contributions by the model's rank across edges. Pure.
   * @param left - A contribution of this input
   * @param right - A contribution of this input
   * @returns Negative when `left` ranks first, positive when `right` does, 0 at one rank: one author, or the target of a
   * `$ref` and its place
   */
  compareContributions(left: ContributionInput, right: ContributionInput): number;
  /**
   * Read the rank of a contribution in the coordinates of its template. Pure.
   * @param contribution - A field's own contribution
   */
  readRank(contribution: ContributionInput): readonly number[];
  /**
   * Express where a declaration below an edge stands in the coordinates of the template that holds the edge. Pure.
   * @param standing - Where it stands in the template of the edge
   * @param edge - The edge; the root has no place
   * @param position - The position of a tuple edge
   */
  placeStanding(standing: Standing, edge: EdgeInput, position: number): Standing;
  /**
   * Create what writes the conditions of contributions in the terms of a template whose place decides some of them
   * (`EdgeInput.rebind`). It binds the ways of a condition once, so one serves for all contributions of the place.
   * @param answers - What the place decides
   */
  createDeclarationBinder(
    answers: PlaceAnswers,
  ): (contribution: ContributionInput) => BoundDeclaration;
  /**
   * Number the child names of an object in the order their handlers are asked at one rank. Pure.
   * @param contributions - Every contribution to the object
   * @returns The places of each name, or undefined when the layout has the same order
   */
  orderHandlerNames(contributions: readonly ContributionInput[]): HandlerOrder | undefined;
}

/** What the mount supplies beside the input. */
export interface MountServices {
  /** Initial data, already copied. */
  readonly initialData: unknown;
  /** Initial form context when `readContext` is not supplied. */
  readonly context?: unknown;
  /** Read the runtime's current context once when the form is allocated. */
  readContext?(): unknown;
  /**
   * Decide a validator-backed condition. A throw is reported as a guard failure.
   * @param gate - A gate whose condition is `guarded`
   * @param value - With `names`, an object of the present named child inputs (empty for an inactive host).
   * Without names, the value of the whole host. Both are what the form shows there, as every other condition reads it.
   * @returns True selects the non-negated branch and false the negated branch. Undefined, a throw, or an absent
   * guard service selects neither.
   */
  guard?(gate: GateInput, value: unknown): boolean | undefined;
}
