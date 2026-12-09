/** Reference boundaries observed in this test file's isolated runner. */
export const comparisonStats = {
  /** Calls to the reference's settlement entry, counting batch members individually. */
  operations: 0,
  /** Initialization calls, including reloads. */
  loads: 0,
  /** Calls whose default choice or lack of one matched the production function. */
  defaultDecisions: 0,
  /** Injection layers compared, including attempts refused by the reference budget. */
  layers: 0,
  /** Ordered writes compared before application. */
  injectWrites: 0,
};
