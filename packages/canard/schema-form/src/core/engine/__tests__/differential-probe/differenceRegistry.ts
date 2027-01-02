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
> = {};

/** Authored forms whose first rejected reference boundary names a limitation. */
export const outsideReferenceRegistry: Readonly<Record<string, string>> = {
  'schema-metadata': 'description',
};
