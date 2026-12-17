import type { Form } from '../../../../structures/state/types/form';
import { journalWrite } from '../journal/journalWrite';

/**
 * The original of a place a whole write truncated (product alignWrittenArrayOrigins.ts:46-60: a position keeps its
 * original only when it lies inside both the extent before the write and the extent the operation ends with, defaults
 * included): at the end of the operation's settlement, each such place still outside its array's extent loses its
 * original, journaled; a place a default made a member again keeps it, except after a clear, which ends every place
 * it vacates (operation.ts:601-608, `endsArraySlots`).
 * @param form - The form; empties `vacated` and may clear `original` of the listed places.
 */
export function dropVacatedOriginals(form: Form): void {
  if (form.vacated.length === 0) return;
  for (const place of form.vacated.splice(0))
    if ((form.clearing || form.pos[place] >= form.members[form.parent[place]]) && form.original[place] !== undefined) {
      journalWrite(form, form.original, place, form.original[place]);
      form.original[place] = undefined;
    }
}
