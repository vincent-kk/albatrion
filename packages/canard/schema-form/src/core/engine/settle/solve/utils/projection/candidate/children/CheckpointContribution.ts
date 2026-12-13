import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath } from '../../../../../types/address';
import type { ModelValue } from '../../../../../types/modelData';
import type { ProjectedField } from '../../../../types/projectedField';
import type { ChildFrontier } from '../../discovery/childFrontier';
import type { ChildContribution, ChildRoute } from '../../recipes/projectionRecipe';
import type { CheckpointRow } from '../rows/CheckpointRow';

/** Resolve one contribution's field and binding independently on first observation. */
export class CheckpointContribution implements ChildContribution {
  private __route__: ChildRoute | undefined;
  private __field__: ProjectedField | undefined;

  /**
   * Hold only the inputs of the demanded ordinal until an observer reopens it.
   * @param __ordinal__ - Exact position within the previous branch
   * @param __parentPointer__ - Address of the current binding host
   * @param token - Typed child name or index
   * @param supplied - Current parent portion for this occurrence
   * @param __row__ - Candidate source and projection coordinates
   * @param __channels__ - Discovery channels stored at this position
   * @param __readRoute__ - Reopen the authored child route
   * @param __readField__ - Resolve the selected row into a projected field
   */
  constructor(
    private readonly __ordinal__: number,
    private readonly __parentPointer__: string,
    readonly token: FieldPath[number],
    readonly supplied: ModelValue,
    private readonly __row__: CheckpointRow,
    private readonly __channels__: ChildFrontier,
    private readonly __readRoute__: (ordinal: number) => ChildRoute | undefined,
    private readonly __readField__: (row: CheckpointRow, contribution: CheckpointContribution, channels: ChildFrontier) => ProjectedField,
  ) {}

  /** Exact position within the previous branch. */
  get ordinal(): number {
    return this.__ordinal__;
  }

  /** Concrete child address available without opening the binding. */
  get pointer(): string {
    return appendSegment(this.__parentPointer__, this.token);
  }

  /** Ordered route, reopened only when projection or an equation needs the binding. */
  get route(): ChildRoute {
    const route = this.__route__ ??= this.__readRoute__(this.__ordinal__);
    if (!route) throw new Error('Missing reopened child position');
    return route;
  }

  /** Bind the same projected occurrence to every consumer in this branch version. */
  get field(): ProjectedField {
    return this.__field__ ??= this.__readField__(this.__row__, this, this.__channels__);
  }
}
