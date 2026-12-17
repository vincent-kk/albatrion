/** The oscillating type gates hide the derived field in the diagnostic sweep. */
export const diagnosticRecordSchema = {
  type: 'object',
  properties: {
    go: { type: 'boolean' },
    stop: { type: 'boolean' },
    p: { type: ['string', 'number'] },
    copy: { type: ['string', 'number'], controls: { derived: '../p' } },
    rate: { type: 'number' },
    manual: {
      type: 'number',
      controls: {
        active: '../copy !== "never" && ../stop !== true',
        derived: '../rate * 10',
      },
    },
    selected: { type: 'number', default: 3, controls: { active: '!../go' } },
  },
  allOf: [
    {
      controls: { active: './go === true && ./stop !== true && ./copy === 42' },
      properties: { p: { type: 'string' } },
    },
    {
      controls: { active: './go !== true || ./stop === true || ./copy !== 42' },
      properties: { p: { type: 'number' } },
    },
  ],
} as const;

/** The committed input from which changing go exhausts the Solve budget. */
export const diagnosticRecordValue = {
  go: false,
  stop: false,
  p: '42',
  rate: 1,
};
