/** Shared record format, pinned references, and sampling boundaries. */
export const protocol = Object.freeze({
  format: 'schema-form-speed/1',
  series: 'binding-diagnostic-v1',
  version: 1,
  catalogVersion: 1,
  recipeVersion: 1,
  widths: [64, 256, 1024, 4096],
  core: ['commit=64', 'commit=256', 'context-change=64', 'leaf-write=256'],
  references: {
    base: [
      'archive/settlement-engine-before-rebuild',
      '41c0ce5b08fb5ddfe79538f2b3e32c4c5563d098',
    ],
  },
  flags: ['--expose-gc', '--max-old-space-size=4096'],
  budgetsMs: { focus: 60_000, standard: 600_000, full: 1_200_000 },
  minMs: 0.5,
  rounds: 5,
  warmups: 5,
  pilotSamples: 3,
  maxRetries: 3,
  aa: { lower: 0.97, upper: 1.06, relativeIqr: 0.1, epsilonFloor: 0.06 },
});
