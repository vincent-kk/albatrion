/** Plain branches expose declared fields while their validation constraints stay separate. */
export const plainBranches = {
  type: 'object',
  properties: { tag: { type: 'string' } },
  oneOf: [
    {
      properties: {
        tag: { const: 'left' },
        shared: { type: 'string', default: 'left' },
        left: { type: 'string', default: 'L' },
      },
    },
    {
      properties: {
        tag: { const: 'right' },
        shared: { type: 'string', default: 'right' },
        right: { type: 'string', default: 'R' },
      },
    },
  ],
};

/** The same branches with an explicit discriminator. */
export const discriminatedBranches = {
  ...plainBranches,
  controls: { discriminator: 'tag' },
};

/** Both active anyOf branches can attach a contribution. */
export const activeAlternatives = {
  type: 'object',
  properties: { enabled: { type: 'boolean' } },
  anyOf: [
    {
      controls: { active: './enabled === true' },
      properties: { left: { type: 'string', default: 'L' } },
    },
    {
      controls: { active: './enabled === true' },
      properties: { right: { type: 'string', default: 'R' } },
    },
  ],
};
