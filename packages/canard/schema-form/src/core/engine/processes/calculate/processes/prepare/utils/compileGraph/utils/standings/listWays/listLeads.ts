import type { EdgeInput } from '../../../../../../../structures/contract/types/graphInput';

/** List what stands between the contributions of an edge. */
export const listLeads = (edge: EdgeInput) =>
  (edge.leads ?? []).map((lead) => ({
    edge,
    input: {
      ...edge.contributions[0],
      referencePriority: undefined,
      isBareReference: undefined,
      readGiving: undefined,
      ...lead,
    },
  }));
