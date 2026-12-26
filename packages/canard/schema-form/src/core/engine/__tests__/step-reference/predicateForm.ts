/** A guard can choose a branch using a validator-only bound. */
export const predicateForm = {
  type: 'object',
  properties: { input: { type: 'number' } },
  if: { required: ['input'], properties: { input: { minimum: 5 } } },
  then: { properties: { result: { type: 'string', default: 'large' } } },
  else: { properties: { result: { type: 'string', default: 'small' } } },
};
