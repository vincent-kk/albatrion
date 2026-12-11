import type { FieldDraft } from '../../../../types/compiledForm';
import type { Graph } from '../../../../types/graph';
import type { EdgeInput } from '../../../../../types/engineContract/formInput';

/**
 * Compile the children of an object field in layout order (MODEL 84: one field per address). Refuses an array layout
 * and two edges of one name.
 * @param g - The graph being compiled.
 * @param drafts - Field drafts by occurrence id.
 * @param edge - The object field's edge.
 * @param id - The object field's occurrence.
 * @param required - The names the object field requires.
 * @param compileChild - Compiles one child and its subtree (`compileField`, passed in so the two files import one way).
 * @returns The short name of the first unsupported feature below, or undefined.
 */
export function compileChildren(g: Graph, drafts: FieldDraft[], edge: EdgeInput, id: number, required: readonly string[],
  compileChild: (g: Graph, drafts: FieldDraft[], edge: EdgeInput, parent: number, required: readonly string[]) => string | undefined): string | undefined {
  const layout = edge.layout();
  if (layout.prefix.length || layout.items) return 'array';
  for (const child of layout.properties) {
    if (g.childByKey[id]!.has(String(child.name))) return 'severalBindings';
    const feature = compileChild(g, drafts, child, id, required);
    if (feature !== undefined) return feature;
  }
  return undefined;
}
