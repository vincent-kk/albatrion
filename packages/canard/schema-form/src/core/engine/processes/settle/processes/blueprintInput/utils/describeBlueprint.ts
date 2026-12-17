import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import {
  EDGE_KIND_PROPERTY,
} from '@/schema-form/core/engine/foundations/constants/edgeKind';

import type { Blueprint } from '../../../../../structures/blueprint';
import type { FormInput } from '../../../structures/contract/types/formInput';
import type { BuildScope, ChildBinding } from '../types/buildScope';
import { compareAuthoredOrder } from './describeBlueprint/compareAuthoredOrder';
import { describeEdge } from './describeBlueprint/describeEdge';
import { describeLayout } from './describeBlueprint/describeLayout';

/** One input per blueprint: a blueprint is immutable, so its input is too. */
const inputs = new WeakMap<Blueprint, FormInput>();

/**
 * Describe a blueprint as the propagation engine's static input. The graph below the root is built on demand,
 * one edge per pair (child entry or item template, the parent's own declarations), so recursion stays finite.
 * @param blueprint - The analysis of one authored root
 * @returns The frozen form input, the same object for the same blueprint
 * @throws Error when an `active` gate that is not a literal has no compiled expression
 */
export function describeBlueprint(blueprint: Blueprint): FormInput {
  const held = inputs.get(blueprint);
  if (held) return held;
  const scope: BuildScope = {
    blueprint,
    expressionsByPath: new Map(blueprint.expressions.map((expression) => [expression.schemaPath, expression])),
    expressionInputs: new Map(),
    layouts: new WeakMap(),
  };
  const root: ChildBinding = { name: EMPTY_STRING, kind: EDGE_KIND_PROPERTY, node: blueprint.root, own: blueprint.root.declarations };
  const input: FormInput = Object.freeze({
    root: describeEdge(scope, root, [], (child) => describeLayout(scope, child)),
    compareContributions: compareAuthoredOrder,
  });
  inputs.set(blueprint, input);
  return input;
}
