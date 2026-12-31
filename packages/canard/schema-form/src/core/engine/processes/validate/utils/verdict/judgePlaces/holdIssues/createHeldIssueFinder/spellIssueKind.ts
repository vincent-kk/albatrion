import type { ValidationIssue } from '../../../../../types/issue';

/** The kind of every issue that cannot be read. */
const UNREADABLE = '';

/**
 * Spell what tells most issues of a place apart: the keyword that failed, where the schema states it, the key it refuses, and
 * the message.
 * @param issue - The issue, which a validator can have made in any way.
 */
export const spellIssueKind = ({
  keyword,
  schemaPath,
  rejectedKey,
  message,
}: ValidationIssue): string => {
  try {
    return [keyword, schemaPath, rejectedKey, message].join('\n');
  } catch {
    return UNREADABLE;
  }
};
