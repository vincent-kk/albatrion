/** The registry lists differences between the engine and the model and is empty when they agree. */
export const differenceRegistry: Readonly<
  Record<
    string,
    {
      /** Generated forms with at least one observation in this class. */
      forms: number;
      /** Digest of the observations, including values and their paths. */
      signature: string;
      /** Name and boundary of a minimal executable form in the corpus. */
      witness: { form: string; operation: number };
    }
  >
> = {
  /** On reload, the engine saves the string `'2'` where the model publishes the number `2`. */
  'one-read-rule': {
    forms: 1,
    signature:
      '6d3eb359edd07c1d3c07c6d7defec27483ad47b5fd06ecf8224d68e35204fedd',
    witness: { form: 'typing-gate-reads-its-own-source', operation: 1 },
  },
};

/** Authored forms whose first rejected reference boundary names a limitation. */
export const outsideReferenceRegistry: Readonly<Record<string, string>> = {
  'schema-metadata': 'description',
};
