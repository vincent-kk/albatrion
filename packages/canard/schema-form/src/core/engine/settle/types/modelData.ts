/** Scalar of the value domain, including the model's absent reading. */
type ModelScalar = string | number | boolean | null | undefined;

/** Acyclic value snapshot. Undefined denotes absence and remains distinct from null. */
export type ModelValue =
  | ModelScalar
  | readonly ModelValue[]
  | { readonly [key: string]: ModelValue };

/** Callable leaf of authored schema or context data, with its authored parameter types. */
interface ModelFunctionSignature {
  /**
   * Invoke a pure function with that function's declared inputs.
   * @param parameters - Acyclic arguments supplied by the consuming declaration
   * @returns The function's authored result
   */
  invoke(...parameters: ModelData[]): unknown;
}

/** Acyclic configuration or context data with pure functions at leaves. */
export type ModelData =
  | ModelScalar
  | ModelFunctionSignature['invoke']
  | readonly ModelData[]
  | { readonly [key: string]: ModelData };

/** Public context record read by declarations, including renderer-provided opaque leaves. */
export type FormContext = Readonly<Record<string, unknown>>;
