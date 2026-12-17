/** Format tool lint diagnostics for the quality tally. */
export default function format(results) {
  return results.flatMap(({ filePath, messages }) =>
    messages.map(({ line, column, message, ruleId }) =>
      filePath + ':' + (line ?? 0) + ':' + (column ?? 0) + ': ' + message + ' [' + (ruleId ?? 'parse') + ']',
    ),
  ).join('\n');
}
