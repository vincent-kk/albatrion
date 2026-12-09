// The journal-only premise pin on K, N1 to N9, S1 to S10, M3 and P13, read from a run of journalOnlyPremise.test.ts,
// with the flag class under decisions.md "Flags are computed only when what they read changed": a flag result is a
// register whose change names its fields in the journal, so no flag change lies outside.

/** Observed facts by scene. */
export const JOURNAL_ONLY_FACTS: Readonly<Record<string, unknown>> = {
  "journalOnly": {
    "totals": {
      "heldSolves": 252,
      "changed": 870,
      "alpha": 0,
      "beta": 0,
      "flags": 0,
      "other": 0
    },
    "outside": []
  }
};
