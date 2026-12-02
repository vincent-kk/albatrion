/** Scalar of the value domain, including the model's absent reading. */
type ModelScalar = string | number | boolean | null | undefined;

/** A callable value retained by identity. */
export type ModelCallable = ModelFunctionSignature['invoke'];

declare const opaqueValue: unique symbol;

/** One opaque object supplied at the public boundary and read by reference. */
export type OpaqueValue = {
  readonly [opaqueValue]: true;
  readonly [key: string]: never;
};

/** Values that have no independently stored descendants. */
export type ModelLeaf =
  | ModelScalar
  | bigint
  | symbol
  | ModelCallable
  | OpaqueValue;

/** Acyclic value snapshot with opaque leaves from the public boundary. */
export type ModelValue =
  | ModelLeaf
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
  | ModelCallable
  | readonly ModelData[]
  | { readonly [key: string]: ModelData };

/** Public context record read by declarations, including renderer-provided opaque leaves. */
export type FormContext = Readonly<Record<string, unknown>>;
