import type { BlueprintGate } from '../../types/node';

/** Nested key material for a clause with its relative owner prerequisites. */
type GateDescriptor = readonly [
  kind: BlueprintGate['kind'],
  schemaPath: string,
  isNegated: boolean,
  hostEdges: BlueprintGate['hostEdges'],
  owners: readonly GateDescriptor[] | undefined,
  isOfFragment: boolean,
  isAssumed: boolean,
  isRefused: boolean,
];

/**
 * Encode an authored clause and its position relative to the template's frame. An answer of the place is told by its
 * question, and a joined condition by its number. The `active` of a definition stands at one address where the definition is a field and where it is a piece of one,
 * and the two are read differently, so the role is part of the description.
 * @param gate - Any constructed gate
 * @returns Kind, authored location, negation, relative owner prerequisites, whether a fragment states it, whether it counts as
 *   passed while nothing is decided and whether the piece it chooses must not apply
 */
export const describeGate = (gate: BlueprintGate): GateDescriptor => [
  gate.kind,
  gate.kind === 'ways'
    ? String(gate.condition.id)
    : gate.answer
      ? [gate.schemaPath, gate.answer.index, gate.answer.isImplied].join(' ')
      : gate.schemaPath,
  !!gate.isNegated,
  gate.hostEdges,
  gate.appliesWhen?.map(describeGate),
  gate.isFragmentActive === true,
  gate.isAssumed === true,
  gate.isRefused === true,
];
