import type { ValidationIssue } from '@/schema-form/types';

export const replacePattern = (
  errorMessage: string,
  details: ValidationIssue['details'],
  value: any,
): string => {
  let message = errorMessage;
  if (details && typeof details === 'object') {
    const keys = Object.keys(details);
    for (let index = 0, innerIndex = keys[0], nextIndex = keys.length; index < nextIndex; index++, innerIndex = keys[index])
      message = message.replace('{' + innerIndex + '}', () => '' + details[innerIndex]);
  }
  message = message.replace('{value}', () => '' + value);
  return message;
};
