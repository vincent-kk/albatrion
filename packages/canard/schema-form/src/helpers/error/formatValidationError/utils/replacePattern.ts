import type { ValidationIssue } from '@/schema-form/types';
import {
  CLOSE_BRACE,
  EMPTY_STRING,
  OPEN_BRACE,
} from '@/schema-form/constants/textDelimiters';

export const replacePattern = (
  errorMessage: string,
  details: ValidationIssue['details'],
  value: any,
): string => {
  let message = errorMessage;
  if (details && typeof details === 'object') {
    const keys = Object.keys(details);
    for (let index = 0, innerIndex = keys[0], nextIndex = keys.length; index < nextIndex; index++, innerIndex = keys[index])
      message = message.replace(OPEN_BRACE + innerIndex + CLOSE_BRACE, () => EMPTY_STRING + details[innerIndex]);
  }
  message = message.replace('{value}', () => EMPTY_STRING + value);
  return message;
};
