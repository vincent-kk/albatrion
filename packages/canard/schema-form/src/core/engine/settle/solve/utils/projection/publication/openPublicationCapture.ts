import { publicationCapture } from './publicationCapture';

/**
 * Own a native assembly capture for one Solve, including reentrant solves.
 * @returns The close operation that restores the enclosing capture without retaining either projection.
 */
export function openPublicationCapture(): () => void {
  const previous = publicationCapture.current;
  publicationCapture.current = new WeakMap();
  return () => { publicationCapture.current = previous; };
}
