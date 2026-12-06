import { isArray } from '@winglet/common-utils/filter';

/**
 * Print generated replay data as a pasteable TypeScript expression. Authored
 * callbacks in the generator are closure-free and keep their source text.
 * @param value - Generated scene or one of its literal values
 * @param depth - Indentation level of this value
 * @returns A literal preserving declaration order and explicit undefined values
 */
export function formatBorrowReplayLiteral(value: unknown, depth = 0): string {
  if (typeof value === 'function') return `(${Function.prototype.toString.call(value)})`;
  if (typeof value === 'bigint') return String(value) + 'n';
  if (value === undefined) return 'undefined';
  if (typeof value === 'number' && (!Number.isFinite(value) || Object.is(value, -0)))
    return Object.is(value, -0) ? '-0' : String(value);
  if (!value || typeof value !== 'object') return JSON.stringify(value);
  const pad = '  '.repeat(depth);
  const entries = isArray(value)
    ? value.map((item) => formatBorrowReplayLiteral(item, depth + 1))
    : Object.entries(value).map(([key, item]) =>
        `${JSON.stringify(key)}: ${formatBorrowReplayLiteral(item, depth + 1)}`);
  const [open, close] = isArray(value) ? ['[', ']'] : ['{', '}'];
  if (!entries.length) return open + close;
  return `${open}\n${entries.map((entry) => pad + '  ' + entry + ',').join('\n')}\n${pad}${close}`;
}
