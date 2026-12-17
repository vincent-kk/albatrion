import type { Form } from '../../../types/form';
import { resolveLiveItem } from '../../selections/resolveLiveItem';

/** Resolve the attached child layout before applying its own placement. */
export function placeSelectedChild(form: Form, child: number, read?: (child: number) => unknown): unknown {
  const live = resolveLiveItem(form, child);
  return form.template[live].placeResolvedChild![form.local[live]](form, live, read);
}
