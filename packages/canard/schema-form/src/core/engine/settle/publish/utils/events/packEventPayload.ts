/**
 * Pack the previous and current readings of one delivered event.
 * The build supplies NODE_ENV; development freezes the payload so one listener cannot change what the next one reads.
 * @param previous - Reading at the first public boundary of the edge
 * @param current - Reading at the last public boundary of the edge
 * @returns The payload handed to every listener of the event
 */
export const packEventPayload = (
  previous: unknown,
  current: unknown,
): { readonly previous: unknown; readonly current: unknown } => {
  const payload = { previous, current };
  return process.env.NODE_ENV !== 'production'
    ? Object.freeze(payload)
    : payload;
};
