/**
 * Keep the answers about positions for one walk. Candidates lie in one another, so what is asked of one is asked of all around it.
 * @param ask - Answers for a position; it may ask for others that hold it.
 */
export function answerOnce(ask: (node: number) => boolean): (node: number) => boolean {
  const known = new Map<number, boolean>();
  return (node) => {
    const answer = known.get(node) ?? ask(node);
    known.set(node, answer);
    return answer;
  };
}
