import type {
  AnalysisContext,
  ConstructionPath,
  TemplateArrangement,
} from '../../../types/analysis';

/**
 * Tell whether the layout of a template waits until a value needs it, because a definition recurs through it: its shape is
 * on the way to it already. What only a deeper level would bring is asked for apart (`layOutTemplates`). Once the graph is published
 * every layout waits, because a reader asks for one level at a time.
 * @param context - Construction state.
 * @param template - The template to build.
 * @param way - The way to it.
 */
export function isRecurring(
  context: AnalysisContext,
  { shape }: Pick<TemplateArrangement, 'shape'>,
  way: ConstructionPath | undefined,
): boolean {
  if (context.isPublished) return true;
  for (let at = way; at; at = at.above) if (at.shape === shape) return true;
  return false;
}
