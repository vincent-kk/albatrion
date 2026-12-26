import { type Address, type Raw, isArray } from '../algebra';
import type { FormInput } from '../waveForm';

/** Read a data path against the scene's containers: a numeric name below `rows` is an index. */
export const toAddress = (names: readonly (string | number)[]): Address =>
  names.map((name) => (/^\d+$/.test(String(name)) ? Number(name) : name));
const parsePath = (target: Raw): Address =>
  toAddress(isArray(target) ? (target as string[]) : [target as string]);

/** Translate a scene step. */
export function toInput(step: Record<string, Raw>): FormInput {
  const [mode, argument] = Object.entries(step)[0]!;
  if (mode === 'reset') return { type: 'reset' };
  if (mode === 'merge' || mode === 'overwrite')
    return { type: mode, value: argument as Record<string, Raw> };
  const [target, ...args] = argument as [Raw, ...Raw[]];
  const path = parsePath(target);
  if (mode === 'set' && isArray(args[0]))
    return { type: 'array', path, edit: { type: 'replace', items: args[0] } };
  if (mode === 'set') return { type: 'set', path, value: args[0] };
  if (mode === 'delete') return { type: 'set', path, value: undefined };
  const [first, second] = args;
  if (mode === 'push')
    return { type: 'array', path, edit: { type: mode, value: first } };
  if (mode === 'insert')
    return {
      type: 'array',
      path,
      edit: { type: mode, index: first as number, value: second },
    };
  if (mode === 'remove')
    return {
      type: 'array',
      path,
      edit: { type: mode, index: first as number },
    };
  if (mode === 'pop' || mode === 'clear')
    return { type: 'array', path, edit: { type: mode } };
  throw new Error('unknown scene step ' + mode);
}
