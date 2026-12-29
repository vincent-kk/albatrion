import type { BlueprintGate } from '../../../../structures/blueprint';

/** Lists of conditions. Each list is one way, and no two ways hold together. */
export type AdmissionWays = readonly (readonly BlueprintGate[])[];

/** When an open alternative takes a container and when it does not. One of the two always holds. */
export interface AdmissionVerdict {
  /** The ways in which it takes the container; empty when it never does. */
  readonly yes: AdmissionWays;
  /** The ways in which it does not. */
  readonly no: AdmissionWays;
}
