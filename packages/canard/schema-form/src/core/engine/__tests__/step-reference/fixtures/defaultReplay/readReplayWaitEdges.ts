/** Canonical scalar slots of the three vertices whose edge is edited. */
const vertexSlots = new Map(['X', 'A', 'B'].map((key) => [`/"${key}"`, key]));

/**
 * Read the induced chooser graph at one captured boundary.
 * @param snapshot - Encoded default dependency list from the selected Solve
 * @returns Ordered X/A/B edges without the staging vertices
 */
export function readReplayWaitEdges(snapshot: unknown): string[] {
  if (!Array.isArray(snapshot) || snapshot[0] !== 'array')
    throw new Error('Missing captured default dependency list');
  const edges: string[] = [];
  for (const [, record] of snapshot[3]) {
    const fields = new Map(record[2]);
    const waiting = fields.get('waitingSlot');
    const prerequisite = fields.get('prerequisiteSlot');
    const from = typeof waiting === 'string' && vertexSlots.get(waiting);
    const to = typeof prerequisite === 'string' && vertexSlots.get(prerequisite);
    if (from && to) edges.push(`${from}:${to}`);
  }
  return edges;
}
