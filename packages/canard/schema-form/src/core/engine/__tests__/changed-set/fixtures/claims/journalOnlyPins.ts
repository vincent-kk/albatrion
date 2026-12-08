// The journal-only premise pin on K, N1 to N9, S1 to S10, M3 and P13 on the present code (6d0b16593), read from a run of journalOnlyPremise.test.ts.

/** Observed facts by scene. */
export const JOURNAL_ONLY_FACTS: Readonly<Record<string, unknown>> = {
  "journalOnly": {
    "totals": {
      "heldSolves": 252,
      "changed": 870,
      "alpha": 0,
      "beta": 0,
      "flags": 2,
      "other": 0
    },
    "outside": [
      "scale context-change: 2 operation solve 1 /reader FLAGS reading changed: flags",
      "S3 an omitEmpty host, a flagged child reading the context, and a sibling write: 2 context { shown: false } solve 1 /host/f FLAGS reading changed: flags"
    ]
  }
};
