/** Closing parenthesis character used in expression parsing, wrapping, and regex patterns. */
export const EXPRESSION_CLOSE_PARENTHESIS = ')';

/** Backslash character used for escape sequences in equality expressions and path scanners. */
export const EXPRESSION_BACKSLASH = '\\';

/** Single quote character used to delimit string literals in control expressions. */
export const EXPRESSION_SINGLE_QUOTE = "'";

/** Double quote character used to delimit string literals in control expressions. */
export const EXPRESSION_DOUBLE_QUOTE = '"';

/** Backtick character used to delimit template literals in control expressions. */
export const EXPRESSION_BACKTICK = '`';

/** Forward slash character opening a comment, regular expression literal, or path in expressions. */
export const EXPRESSION_SLASH = '/';

/** Asterisk character forming block-comment delimiters in expression scanning. */
export const EXPRESSION_ASTERISK = '*';

/** Alternation operator used when combining regular expression branches. */
export const REGEX_ALTERNATION = '|';

/** Dot character indicating JavaScript property access on an identifier or reference. */
export const EXPRESSION_PROPERTY_ACCESS_DOT = '.';

/** Global search flag passed to `RegExp` for expression read-path matching. */
export const REGULAR_EXPRESSION_GLOBAL_FLAG = 'g';
