import type { FormReading } from '../../types/formReading';

/**
 * Find the live child of an object occurrence under a declared name; several template children may share a name
 * (alternative branches) and at most the first live one answers.
 * @param state - The state; reads the template's name index, the instance map and liveness.
 * @param id - A live object occurrence id.
 * @param key - A child name as declared in the object's template.
 * @returns The child's occurrence id, or -1 when the name is undeclared or no child of that name is live.
 */
export function findLiveChild(state: FormReading, id: number, key: string): number {
  const list = state.contentTemplate[id].childByKey[state.contentLocal[id]]!.get(key);
  if (list === undefined) return -1;
  const instanceMap = state.contentMap[id];
  for (let listIndex = 0; listIndex < list.length; listIndex++)
    if (state.live[instanceMap[list[listIndex]]]) return instanceMap[list[listIndex]];
  return -1;
}
