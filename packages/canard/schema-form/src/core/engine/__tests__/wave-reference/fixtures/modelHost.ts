import Ajv from 'ajv';

import type { Host } from '../blueprint';

/** The conversions of the model's scene host: decimal text and booleans read as numbers, booleans as text. */
export const MODEL_HOST: Host = {
  conversions: {
    asString: (value) =>
      typeof value === 'boolean' ? String(value) : undefined,
    fallback: (value) => {
      if (typeof value === 'boolean') return Number(value);
      return typeof value === 'string' && /^\d+$/.test(value)
        ? Number(value)
        : undefined;
    },
  },
  validator: (schema) => {
    const validate = new Ajv({ strict: false }).compile(schema as object);
    return (value) => validate(value) === true;
  },
};
