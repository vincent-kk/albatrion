import type { EdgeInput, HostInput } from '../../../../../../../structures/contract/types/graphInput';

/** Where a declaration of the field itself stands. */
const OWN_HOST: HostInput = Object.freeze({ climbSteps: 0 });

/** List what stands between the contributions of an edge. All of it is the field's own, also where the first contribution is its parent's. */
export const listLeads = (edge: EdgeInput) =>
  (edge.leads ?? []).map((lead) => ({
    edge,
    input: {
      ...edge.contributions[0],
      host: OWN_HOST,
      referencePriority: undefined,
      isBareReference: undefined,
      readGiving: undefined,
      ...lead,
    },
  }));
