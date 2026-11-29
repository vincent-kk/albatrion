/** Scalar of the value domain, including the model's absent reading. */
type ModelScalar = string | number | boolean | null | undefined;

/** Acyclic value snapshot. Undefined denotes absence and remains distinct from null. */
export type ModelValue =
  | ModelScalar
  | readonly ModelValue[]
  | { readonly [key: string]: ModelValue };

/** An authored function supplied under the model's purity requirement. */
export type PureFunction = (...parameters: never[]) => unknown;

/** Acyclic configuration or context data with pure functions at leaves. */
export type ModelData =
  | ModelScalar
  | PureFunction
  | readonly ModelData[]
  | { readonly [key: string]: ModelData };
