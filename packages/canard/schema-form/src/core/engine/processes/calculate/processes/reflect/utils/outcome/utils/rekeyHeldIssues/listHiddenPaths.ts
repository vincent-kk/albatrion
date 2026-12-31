import type { FieldNodeRecord } from '../../../../../../../../structures/record';
import type { OutcomeScope } from '../../../../types/outcomeScope';

/**
 * List the fields that an operation hid while the object around them stayed, by the address they had before it. Nobody edits those places
 * now. A field that left because its object became one value, or came under another declaration, is not among them: its place has another
 * editor.
 * @param scope - The outcome's publication scope, after the departures step.
 */
export function listHiddenPaths<Self extends FieldNodeRecord<Self>>({ engine, binding, retired, target }: OutcomeScope<Self>): Set<string> {
  const hidden = new Set<string>();
  for (const { path, __parent__: parent } of retired.values()) {
    if (!parent || parent === target || parent.isDetached) continue;
    if (engine.read(binding.refs.get(parent)!)?.childRefs) hidden.add(path);
  }
  return hidden;
}
