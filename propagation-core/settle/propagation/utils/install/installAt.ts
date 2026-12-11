import type { Form } from '../../types/form';
import { createContainers } from './createContainers';
import { installValue } from './installValue';

/**
 * Install a value at an occurrence by a caller write, a default fill, an injection or a group member write
 * (MODEL 84): every ancestor slot whose stored source is not a plain object takes a fresh empty object, then the
 * value goes into the stored sources. A derived evaluation is not an install and creates no containers.
 *
 * @param form - the mounted form; writes stored sources, journaled, and may create or retire items.
 * @param id - the occurrence id written.
 * @param value - the value to install; undefined clears the source.
 * @param whole - true for a whole write, which sets the keys it names, clears the sources of live descendants it
 * does not name, keeps those of fields that are not live (MODEL How a write is judged) and makes live derived
 * descendants stale.
 */
export function installAt(
  form: Form,
  id: number,
  value: unknown,
  whole: boolean,
) {
  createContainers(form, id);
  installValue(form, id, value, whole);
}
