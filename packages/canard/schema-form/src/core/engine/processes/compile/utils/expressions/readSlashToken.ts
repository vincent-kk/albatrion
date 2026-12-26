import { continuesPathExpression } from './readSlashToken/continuesPathExpression';
import { readCommentEnd } from './readSlashToken/readCommentEnd';
import { readPatternEnd } from './readSlashToken/readPatternEnd';
import { scanPatternBody } from './readSlashToken/scanPatternBody';
import { JSON_POINTER_PATH_STICKY_REGEX } from './regex';

/**
 * Classify a slash that can open a comment, regular expression literal or path.
 * @param expression - Authored expression text
 * @param index - Position of a `/` in code
 * @param isAfterValue - True when the slash follows a value, so it can only divide or open a comment
 * @returns The exclusive end of a comment or literal, a matched path, or -1 to continue scanning.
 */
export const readSlashToken = (
  expression: string,
  index: number,
  isAfterValue: boolean,
): number | string => {
  const commentEnd = readCommentEnd(expression, index);
  if (commentEnd >= 0) return commentEnd;
  if (isAfterValue) return -1;

  JSON_POINTER_PATH_STICKY_REGEX.lastIndex = index;
  const path = JSON_POINTER_PATH_STICKY_REGEX.exec(expression)?.[0];
  const pathEnd = path === undefined ? -1 : index + path.length;
  const body = scanPatternBody(expression, index, pathEnd);
  if (!body) return path ?? -1;
  const patternEnd = readPatternEnd(expression, body.closingIndex);
  if (patternEnd < 0) return path ?? -1;

  if (
    path === undefined ||
    body.isPatternRequired ||
    body.closingIndex === pathEnd
  )
    return patternEnd;
  if (
    !body.hasClass ||
    continuesPathExpression(expression, pathEnd, body.closingIndex)
  )
    return path;
  return patternEnd;
};
