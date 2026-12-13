import { createFlatSchema } from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/createFlatSchema';
import { createFlatValue } from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/createFlatValue';
import { summarizeSamples } from './summarizeSamples';
import type { Arm } from './types';

/** Build a flat width fixture once so fixture inputs are outside the retained heap measurement. */
function createWidth(fieldCount: number) {
  return {
    schema: createFlatSchema(fieldCount),
    initialValue: createFlatValue(fieldCount, 0),
  };
}

/**
 * Compare retained heap at two field counts with mounted forms held across collection.
 * Each reading measures the same live form and mounted read set after four collections.
 * @param arm - Frozen bundle that owns each mounted tree
 * @param small - Positive count of numbered leaves in the small tree
 * @param large - Count of numbered leaves in the large tree, greater than small
 * @param repeats - Number of independent paired differences
 * @param collect - Available only when Node enables forced collection
 * @returns Bytes per field and the individual paired slopes in acquisition order
 */
export async function measureMemory(
  arm: Arm,
  small: number,
  large: number,
  repeats: number,
  collect: () => void,
) {
  const { engine } = arm;
  const smaller = createWidth(small);
  const larger = createWidth(large);
  /** Read the live heap after giving prior mounts four chances to be collected. */
  const readHeap = () => {
    for (let pass = 0; pass < 4; pass++) collect();
    return process.memoryUsage().heapUsed;
  };
  /** Keep one fresh root live until after measuring its heap difference. */
  const readRetainedBytes = async ({
    schema,
    initialValue,
  }: ReturnType<typeof createWidth>) => {
    const before = readHeap();
    const root = engine.create(schema, initialValue);
    if (engine.settle) await engine.settle();
    const after = readHeap();
    void root.value;
    return after - before;
  };
  await readRetainedBytes(smaller);
  await readRetainedBytes(larger);
  const differences: number[] = [];
  for (let repeat = 0; repeat < repeats; repeat++) {
    const smallBytes = await readRetainedBytes(smaller);
    const largeBytes = await readRetainedBytes(larger);
    differences.push((largeBytes - smallBytes) / (large - small));
  }
  return {
    arm: arm.name,
    bytesPerField: summarizeSamples(differences),
    samples: differences,
  };
}
