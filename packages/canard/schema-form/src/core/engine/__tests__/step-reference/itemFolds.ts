/** A list selects between independently declared numeric and text item folds. */
export const itemFolds = {
  type: 'object',
  properties: {
    numeric: { type: 'boolean' },
    list: {
      type: 'array',
      allOf: [
        {
          controls: { active: '../numeric === true' },
          items: { type: 'number' },
        },
        {
          controls: { active: '../numeric === false' },
          items: { type: 'string' },
        },
      ],
    },
  },
};
