import type { ModelValue } from '../../types/modelData';

/** An immutable object of the model value domain, including file-independent opaque extras. */
export type ModelObject = Readonly<Record<string, ModelValue>>;
