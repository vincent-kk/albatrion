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
  'attach-fires': {
    forms: 2,
    signature:
      '7511bbc37d8014716c4f13c863867f7860191282d451908f874ffb200faa30fe',
    witness: { form: 'live-rule-attachment', operation: 1 },
  },
  'batch-is-fold': {
    forms: 5,
    signature:
      'b5884e57fba933accaefdebb42c6995534cf0cd25f5234e1a7f284e7ba1f87e1',
    witness: { form: 'batch-reads-and-reverses', operation: 1 },
  },
  budget: {
    forms: 3,
    signature:
      '0ca93282af1ec927fc5776351bd493eabe9e92c112573b5ea93b97cba550cd1d',
    witness: { form: 'derived-condition-loop', operation: 1 },
  },
  'container-default-fills-rest': {
    forms: 1,
    signature:
      'd0c9fda705948bd17c2903c2ab85c8520dd0eb01789d9c3f32876b4ca82b010b',
    witness: { form: 'container-default-rest', operation: 0 },
  },
  counts: {
    forms: 2,
    signature:
      '47199f0a64a89296fb4bf9b929154c1acdd18ab490382e2a21550ac656c054e4',
    witness: { form: 'mutual-injection-budget', operation: 1 },
  },
  'default-order': {
    forms: 3,
    signature:
      'a4f44b0fa6d8a06f7066ec8b03b675c98961cf9ca54429b47f49d6d348269823',
    witness: { form: 'fills/default-chosen-by-a-filled-default', operation: 0 },
  },
  'departure-resolver-wins': {
    forms: 1,
    signature:
      '816a3347abf9195eb5692d2b4f54d21f08da18e3cab8a44551c9583b241887d7',
    witness: {
      form: 'final-departure-resolver-replaces-revival-write',
      operation: 1,
    },
  },
  'derived-per-solve': {
    forms: 1,
    signature:
      '4cf40561c26681fda6ba63150252b2bbc2e8fc7a95878b6477dd4c1f5e052ffb',
    witness: {
      form: 'requirements/derived-parent-overwrites-a-derived-child',
      operation: 1,
    },
  },
  'handler-mutates-shared-input': {
    forms: 1,
    signature:
      '71a9e88bf20dcdd2266e22c9faab96a1a52dadc761f01597fb82878c0619d8b4',
    witness: { form: 'handler-mutates-arguments', operation: 1 },
  },
  'handler-write-refused': {
    forms: 1,
    signature:
      '7bb0fc38ec442abb962d852d5240508c7e0b19f57d20d58e76220fb52c5b6e90',
    witness: { form: 'handler-public-write', operation: 1 },
  },
  'layer-rank': {
    forms: 1,
    signature:
      'f6677ed0b7c5a0877e2ab904580a7d221886d82f0acdec48283a92306d8caa35',
    witness: { form: 'default-placement', operation: 0 },
  },
  'load-protects-initial-values': {
    forms: 6,
    signature:
      '9df1b203adc575ef2000d88b19f867d36fa86c434665e9d166bc4a3f47ae0a89',
    witness: { form: 'supplied-derived', operation: 0 },
  },
  'never-live-reaction-write': {
    // Whether to keep reactions at a field never live in a completed Solve is open with the owner.
    forms: 3,
    signature:
      'f7cf9483b070534d56a20e1ed18cf9ef7b883c89c4119570522e14ad3b1139dd',
    witness: { form: 'hidden-reaction-write-reverted', operation: 1 },
  },
  'one-read-rule': {
    forms: 2,
    signature:
      '803c959e150ef6ab3223c31647b6f6a895fe40abd8f2c5df9a13cccc3cc4c80d',
    witness: { form: 'trimmed-condition', operation: 0 },
  },
  'recursive-reference-admission': {
    forms: 1,
    signature:
      '8d94332e736fe49ffbe926d3b2801993b862ec4b377336dfb3c1e55b587798ef',
    witness: { form: 'recursive-reference', operation: 0 },
  },
  'rules-after-defaults': {
    forms: 1,
    signature:
      'f14fedddf5b8236a2b55ee38b361287b6cd59c00da522d47653b8c60df7b1934',
    witness: { form: 'default-before-handler', operation: 0 },
  },
  'throw-changes-nothing': {
    forms: 1,
    signature:
      '46b817685e54542b13119bedbc104e5a9826969e0a408c6f09bc2b8cd0926d98',
    witness: { form: 'throwing-condition', operation: 1 },
  },
  'tuple-omits-declared-position': {
    forms: 2,
    signature:
      '5585399b40baa5371409b5db92425759da03da33b043ecbe235b8be7715fdb18',
    witness: { form: 'fixed-tuple', operation: 0 },
  },
  'union-view': {
    forms: 3,
    signature:
      'fa85eab8b2ee7b0cf09132076b48b276f74a8215240f708ddf2cacd3f5ab0405',
    witness: { form: 'union-source', operation: 1 },
  },
  'whole-write-keeps-hidden': {
    forms: 1,
    signature:
      'c2630b29af7bf72b7d4e279b62d56bedebf586f0b9e5cfd8b0e3e574962421fd',
    witness: { form: 'whole-write-omits-hidden', operation: 2 },
  },
  'write-creates-null-ancestor': {
    forms: 1,
    signature:
      'cc1c1f07beba8bb773b15601fd0905190fbaa01c4d5a63d99e0745c682b20c84',
    witness: { form: 'automatic-write-under-null', operation: 1 },
  },
};

/** Authored forms whose first rejected reference boundary names a limitation. */
export const outsideReferenceRegistry: Readonly<Record<string, string>> = {
  'schema-metadata': 'description',
};
