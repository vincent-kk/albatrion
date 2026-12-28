import { isArray } from '@winglet/common-utils/filter';

import { readTrimmedArray } from '../../../../../../../foundations/utils/projection/readTrimmedArray';

/**
 * Read the object a published value showed as an output. A condition can have changed the setting that trims an array
 * since then, so the array itself tells whether it was trimmed.
 * @param published - The value a container published last.
 * @returns The prefix an array was trimmed to, or the value itself.
 */
export function readShownOutput(published: unknown): unknown {
  return (isArray(published) && readTrimmedArray(published)) || published;
}
