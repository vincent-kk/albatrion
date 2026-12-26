/** An outer schema predicate and an inner expression both guard one deep leaf. */
export const nestedConjunction = {
  type: 'object',
  properties: {
    enabled: { type: 'boolean' },
    box: {
      type: 'object',
      properties: {
        ready: { type: 'boolean' },
        inner: {
          type: 'object',
          properties: { value: { type: ['string', 'number'] } },
        },
      },
    },
  },
  if: { required: ['enabled'], properties: { enabled: { const: true } } },
  then: {
    properties: {
      box: {
        allOf: [
          {
            controls: { active: './ready === true' },
            properties: {
              inner: { properties: { value: { type: 'number' } } },
            },
          },
        ],
      },
    },
  },
};

/** A field control applies only when its enclosing overlay is selected. */
export const scopedFieldControls = {
  type: 'object',
  properties: {
    enabled: { type: 'boolean' },
    box: { type: 'object', properties: { label: { type: 'string' } } },
  },
  allOf: [
    {
      controls: { active: './enabled === true' },
      properties: {
        box: {
          controls: {
            fields: [{ targets: ['label'], controls: { active: true } }],
          },
        },
      },
    },
  ],
};

/** A selected declaration can supply an occurrence independently of an inactive sibling. */
export const alternativeAdmission = {
  type: 'object',
  properties: {
    label: {
      type: 'string',
      controls: { active: false, default: 'base' },
    },
  },
  allOf: [
    {
      controls: { active: true },
      properties: { label: { type: 'string', default: 'alternative' } },
    },
  ],
};
