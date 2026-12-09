/**
 * Take the next field frame in the solved view's ordered traversal.
 * @param pending - Frames already scheduled from the candidate projection
 * @returns The next frame, if one remains
 */
export function takeProjectedReading<Frame>(
  pending: Frame[],
): Frame | undefined {
  return pending.pop();
}
