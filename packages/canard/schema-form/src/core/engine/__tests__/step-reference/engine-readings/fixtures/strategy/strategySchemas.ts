/** The shared object declaration reads its child as a number when it branches. */
export const branch = {
  type: 'object',
  properties: { x: { type: 'number' } },
} as const;

/** The same object declaration with one explicit terminal statement. */
export const terminal = { ...branch, options: { terminal: true } } as const;

/** A selector used by the gated fixtures and their render counterparts. */
export const flag = { type: 'boolean' } as const;
