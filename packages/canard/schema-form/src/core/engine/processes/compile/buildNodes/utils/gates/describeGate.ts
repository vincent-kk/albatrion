import type { BlueprintGate } from '../../../../../structures/blueprint';

/** Nested key material for a clause with its relative owner prerequisites. */
type GateDescriptor = readonly [
  kind: BlueprintGate['kind'],
  schemaPath: string,
  isNegated: boolean,
  hostEdges: BlueprintGate['hostEdges'],
  owners: readonly GateDescriptor[] | undefined,
];

/**
 * Encode an authored clause and its position relative to the template's frame.
 * @param gate - Any constructed gate
 * @returns Kind, authored location, negation and relative owner prerequisites
 */
export const describeGate = (gate: BlueprintGate): GateDescriptor => [
  gate.kind,
  gate.schemaPath,
  !!gate.isNegated,
  gate.hostEdges,
  gate.appliesWhen?.map(describeGate),
];
