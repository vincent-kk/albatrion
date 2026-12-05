import { EMPTY_OBJECT } from '@winglet/common-utils/constant';

import type { InstanceId } from '../../../types/address';
import type { HandlerContext } from '../../../types/solvedState';

/** Context coordinates that remain valid when a scalar reading survives a publication. */
export class LocalReadingContext implements HandlerContext {
  /**
   * Keep only the values owned by the reading.
   * @param dataPath - Data pointer of the reading
   * @param schemaPath - Schema path addressed by its effective declaration
   * @param jsonSchema - Effective schema of this occurrence
   * @param __parent__ - Parent lifetime in the occurrence directory
   */
  constructor(
    readonly dataPath: HandlerContext['dataPath'],
    readonly schemaPath: HandlerContext['schemaPath'],
    readonly jsonSchema: HandlerContext['jsonSchema'],
    private readonly __parent__: InstanceId | undefined,
  ) {}

  /** Parent lifetime used by the publishing view. */
  get parent(): InstanceId | undefined { return this.__parent__; }

  /** No parent value belongs to the unbound reading. */
  get parentValue(): HandlerContext['parentValue'] { return null; }

  /** No parent schema belongs to the unbound reading. */
  get parentJSONSchema(): HandlerContext['parentJSONSchema'] { return null; }

  /** Root value is supplied by the publishing view. */
  get rootValue(): HandlerContext['rootValue'] { return undefined; }

  /** The view supplies its root schema when the context is observed. */
  get rootJSONSchema(): HandlerContext['rootJSONSchema'] { return this.jsonSchema; }

  /** The form context belongs to the publishing view. */
  get context(): HandlerContext['context'] { return EMPTY_OBJECT; }
}
