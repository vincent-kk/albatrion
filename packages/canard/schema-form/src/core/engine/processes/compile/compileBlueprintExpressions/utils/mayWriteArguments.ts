/** An assignment, `++`, `--`, `delete`, a tagged template, or a comment, which can stand between a name and its call. */
const WRITE =
  /(?:^|[^=!<>])=(?![=>])|<<=|>>=|\+\+|--|\bdelete\b|[\p{ID_Continue}$)\]]\s*`|\/[/*]/u;

/** A parenthesis with the name before it, or with a character after which it can open a call. */
const CALL =
  /([\p{ID_Continue}$]+|\?\.|[^\s([{,;:?=<>!&|+\-*%~^.])\s*\(/gu;

/** Words an expression can stand after in parentheses. */
const KEYWORDS: ReadonlySet<string> = new Set(
  'await case else if in instanceof of return switch typeof void while'.split(' '),
);

/** Functions and methods that change neither what they are called on nor what they are given. */
const READERS: ReadonlySet<string> = new Set(
  [
    'at concat entries every filter find findIndex findLast findLastIndex flat flatMap forEach has includes indexOf',
    'isArray join keys lastIndexOf map reduce reduceRight slice some toReversed toSorted toSpliced values with',
    'charAt charCodeAt codePointAt endsWith localeCompare match matchAll normalize padEnd padStart repeat replace',
    'replaceAll search split startsWith substring test toLowerCase toString toUpperCase trim trimEnd trimStart',
    'BigInt Boolean Date Number Set String hasOwn hasOwnProperty is isFinite isInteger isNaN isSafeInteger now parse',
    'parseFloat parseInt stringify structuredClone toFixed toISOString toLocaleString toPrecision valueOf',
    'abs ceil floor max min pow round sign sqrt trunc',
    'getDate getDay getFullYear getHours getMilliseconds getMinutes getMonth getSeconds getTime',
  ]
    .join(' ')
    .split(' '),
);

/**
 * Tell whether an expression may change a list or an object it reads, as `sort` does. Its text decides: it may when it
 * assigns, or calls anything not known to read alone. A string that looks like either costs a copy and hides nothing.
 * @param code - The expression with its paths replaced.
 * @param readsContext - Whether it reads the form context. A function from there can have the name of any method, so every
 *   call counts.
 * @returns False only where the text shows that it reads alone.
 */
export const mayWriteArguments = (
  code: string,
  readsContext: boolean,
): boolean => {
  if (WRITE.test(code)) return true;
  for (const [, callee] of code.matchAll(CALL))
    if (!KEYWORDS.has(callee) && (readsContext || !READERS.has(callee)))
      return true;
  return false;
};
