/**
 * Read a legacy test observation from its original subject.
 * @param subject - The object that held the observation
 * @param name - The observation's original property key
 * @returns The recorded observation, or undefined for a missing subject
 * @throws Error when the native engine has no such observation
 */
export function readRetiredObservation(
  subject: object | null | undefined,
  name: string,
) {
  if (subject == null) return undefined;
  if (!(name in subject))
    throw new Error(`Settlement observation unavailable: ${name}`);
  return Reflect.get(subject, name);
}
