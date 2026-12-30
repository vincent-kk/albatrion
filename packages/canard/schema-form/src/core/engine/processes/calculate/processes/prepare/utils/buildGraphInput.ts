import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import {
  EDGE_KIND_PROPERTY,
} from '@/schema-form/core/engine/foundations/constants/edgeKind';

import type { Blueprint } from '../../../../../structures/blueprint';
import type {
  GraphInput,
  PlaceAnswers,
} from '../../../structures/contract/types/graphInput';
import type { BuildScope, ChildBinding } from '../types/buildScope';
import { compareAuthoredOrder } from './buildGraphInput/compareAuthoredOrder';
import { buildEdge } from './buildGraphInput/buildEdge';
import { buildLayout } from './buildGraphInput/buildLayout';
import { createDeclarationBinder } from './buildGraphInput/createDeclarationBinder';
import { orderHandlerNames } from './buildGraphInput/orderHandlerNames';
import { placeStanding } from './buildGraphInput/placeStanding';
import { readRank } from './buildGraphInput/readRank';

/** One input per blueprint: a blueprint is immutable, so its input is too. */
const inputs = new WeakMap<Blueprint, GraphInput>();

/**
 * Build the propagation engine's static input from a blueprint. The graph below the root is built on demand,
 * one edge per child entry or item position and parent declaration list, so recursion stays finite.
 * @param blueprint - The analysis of one authored root
 * @returns The frozen graph input, the same object for the same blueprint
 * @throws Error when an `active` gate that is not a literal has no compiled expression
 */
export function buildGraphInput(blueprint: Blueprint): GraphInput {
  const held = inputs.get(blueprint);
  if (held) return held;
  const scope: BuildScope = {
    blueprint,
    expressionsByPath: new Map(blueprint.expressions.map((expression) => [expression.schemaPath, expression])),
    expressionInputs: new Map(),
    watchLists: new WeakMap(),
    wayLists: new WeakMap(),
    layouts: new WeakMap(),
  };
  const root: ChildBinding = { name: EMPTY_STRING, kind: EDGE_KIND_PROPERTY, node: blueprint.root, own: blueprint.root.declarations };
  const input: GraphInput = Object.freeze({
    root: buildEdge(scope, root, [], (child) => buildLayout(scope, child)),
    inputs: blueprint.inputs,
    compareContributions: compareAuthoredOrder,
    orderHandlerNames,
    placeStanding,
    readRank,
    createDeclarationBinder: (answers: PlaceAnswers) =>
      createDeclarationBinder(scope, answers),
  });
  inputs.set(blueprint, input);
  return input;
}
