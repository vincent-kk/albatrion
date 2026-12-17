/** A form the computing part does not serve, named by its first unsupported feature. */
export interface UnsupportedForm {
  /** The short name of the first feature outside the compiled scope, read from `FormInput` alone. */
  readonly unsupported: string;
}
