import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionRecipe } from './projectionRecipe';

/** Working observations can read the current candidate's evidence without changing it. */
export class LayoutProjectionRecipes extends WeakMap<ProjectedField, ProjectionRecipe> {
  private readonly invalidated = new WeakSet<ProjectedField>();

  constructor(
    private readonly readCandidate: (field: ProjectedField) => ProjectionRecipe | undefined,
  ) {
    super();
  }

  override get(field: ProjectedField): ProjectionRecipe | undefined {
    return super.get(field) ??
      (this.invalidated.has(field) ? undefined : this.readCandidate(field));
  }

  override has(field: ProjectedField): boolean {
    return this.get(field) !== undefined;
  }

  override delete(field: ProjectedField): boolean {
    if (super.delete(field)) return true;
    if (this.invalidated.has(field) || !this.readCandidate(field)) return false;
    this.invalidated.add(field);
    return true;
  }
}
