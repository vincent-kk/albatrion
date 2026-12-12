// Probe 6d: replacement of settle/publish/utils/delivery/compareDeliveryEmissions.ts (p6/plugin.mts resolves the
// product module here; relative imports resolve from the original's location). A product root keeps the original
// function (imported by absolute path, which the plugin leaves alone for this file). A core root (its settlement state
// holds `.form`) runs the same decision over the core's state: candidates (lines 59-90 of the original), causes
// (collectInputRefreshCauses.ts:21-80 over the core members the entries stage), the stored source read through
// readInputComparisonLeaf (lines 105-121) and the shown reading through readInputEmission (lines 141-151).
import { compareDeliveryEmissions as productCompare } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/publish/utils/delivery/compareDeliveryEmissions.ts';
import { find } from '../../../../navigation';
import { readInputEmission } from '../readings/readInputEmission';
import { sameInputEmission } from '../readings/sameInputEmission';
import { inputScreenMembers } from './inputScreenMembers';
import { releaseHeldInputEmission } from './releaseHeldInputEmission';
import { EMPTY_ITEM_COMPARISON } from './utils/readInputComparisonLeaf';
import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';
import * as coreNs from '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1/propagation/index.ts';
const { LEAF, ARRAY, VIRTUAL } = ((coreNs as any).default ?? coreNs) as any;

/**
 * A core member (staged by p5/entries.mts): the product's InputScreenMember fields the decision reads, with the core's
 * source facts in place of `previousSources`: `changedSlots` lists the instances whose stored slot this member changed
 * (form.sourceTouched against its first-touch value), and `paths` the pointer of every field in previousFields.
 */
interface CoreMember {
  readonly core: true;
  readonly addressedWrites?: ReadonlyMap<string, boolean>;
  readonly emitter?: { instance: number; lifetime: any };
  readonly foreignReactionWrites?: ReadonlyMap<string, boolean>;
  readonly changedSlots: readonly number[];
  readonly previousFields: Map<number, unknown>;
  readonly changedValues: Set<number>;
}

/** addressesInputField.ts:38-50: the field itself, a written descendant, or an ancestor written whole. */
function addresses(path: string, writes: ReadonlyMap<string, boolean> | undefined): boolean {
  if (!writes?.size) return false;
  for (const [written, coversChildren] of writes)
    if (written === path || isDescendantPath(written, path) || (coversChildren && isDescendantPath(path, written))) return true;
  return false;
}

export function compareDeliveryEmissions(context: any): any {
  const { root } = context;
  const runtime = root.runtime;
  const state = runtime.settlementState;
  if (!state || !state.form) return productCompare(context);
  const { inputEmissions, heldInputEmissions } = runtime;
  runtime.inputEmissions = undefined;
  const members: CoreMember[] | undefined = inputScreenMembers.get(context) as any;
  inputScreenMembers.delete(context);
  if (!inputEmissions?.length && !heldInputEmissions?.size) return undefined;
  const { form } = state;
  const instances: WeakMap<object, number> = state.occurrenceOf;
  const fields = { get: (id: number) => (form.live[id] ? state.readField(id) : undefined) };
  const last = new Map<any, any>();
  for (const [key, emission] of heldInputEmissions ?? []) {
    if (context.enteredNodes.has(emission.node)) releaseHeldInputEmission(heldInputEmissions, emission);
    else last.set(key, emission);
  }
  for (const emission of inputEmissions ?? []) if (emission.lifetime?.active !== false) last.set(emission.lifetime ?? emission.node, emission);
  const candidates = new Map<number, { field: any; emissions: any[] }>();
  for (const [key, emission] of last) {
    const instance = instances.get(emission.node);
    const field = instance === undefined ? undefined : fields.get(instance);
    if (instance === undefined || !field || emission.lifetime?.active === false || emission.node.isDetached || find(root, field.context.dataPath) !== emission.node) {
      const previous = heldInputEmissions?.get(key);
      if (previous) releaseHeldInputEmission(heldInputEmissions, previous);
      continue;
    }
    const sharing = candidates.get(instance);
    if (sharing) sharing.emissions.push(emission);
    else candidates.set(instance, { field, emissions: [emission] });
  }
  if (!candidates.size) {
    runtime.heldInputEmissions = undefined;
    return undefined;
  }
  const causes = members && collectCauses(state, members, candidates.keys());
  const screens = new Map<any, any>();
  for (const [instance, { field, emissions }] of candidates) {
    const cause = causes?.get(instance);
    const wasTouched = cause !== undefined;
    const stored = wasTouched || emissions.some((e) => heldInputEmissions?.get(e.lifetime ?? e.node) !== e)
      ? readStored(state, instance, runtime.misfitPaths)
      : undefined;
    for (const emission of emissions) {
      const { node, value, lifetime } = emission;
      const key = lifetime ?? node;
      const previous = heldInputEmissions?.get(key);
      let screen = screens.get(node);
      if (!screen) {
        screen = { touched: wasTouched, cause: cause ?? null, readingDiffers: false };
        screens.set(node, screen);
      }
      if (!wasTouched && previous === emission) {
        (screen.unheld ??= []).push(emission);
        continue;
      }
      if (previous) releaseHeldInputEmission(heldInputEmissions, previous);
      if (sameInputEmission(stored, value, EMPTY_ITEM_COMPARISON)) continue;
      if (wasTouched && !screen.readingDiffers && !sameInputEmission(node.__value__, readInputEmission(node, value, field, instances as any, fields as any)))
        screen.readingDiffers = true;
      (screen.unheld ??= []).push(emission);
      const held = (runtime.heldInputEmissions ??= new Map());
      held.set(key, emission);
      if (lifetime)
        lifetime.releaseHeldEmission = () => {
          releaseHeldInputEmission(held, emission);
          if (held.size === 0 && runtime.heldInputEmissions === held) runtime.heldInputEmissions = undefined;
        };
    }
  }
  if (runtime.heldInputEmissions?.size === 0) runtime.heldInputEmissions = undefined;
  return screens;
}

/**
 * collectInputRefreshCauses.ts:21-80 over core members, last to first: a pending instance is touched by a member when it
 * had no binding at the member's start (it entered in that member), its published value changed, the member addressed
 * it, or the member changed the stored slot of the field or of a descendant (its assembled stored source, readStoredSource).
 */
function collectCauses(state: any, members: readonly CoreMember[], candidates: Iterable<number>): Map<number, any> {
  const { form } = state;
  const pending = new Set(candidates);
  const causes = new Map<number, any>();
  const absent = new Set<number>();
  const within = (changed: number, x: number) => {
    for (let at = changed; at >= 0; at = form.parent[at]) if (at === x) return true;
    return false;
  };
  for (let index = members.length - 1; index >= 0 && pending.size; index--) {
    const m = members[index];
    if (!m.core) continue;
    for (const instance of pending) {
      if (absent.has(instance)) continue;
      const path = state.records[instance]?.path;
      const entered = m.previousFields.has(instance) && m.previousFields.get(instance) === undefined;
      if (entered || m.changedValues.has(instance) || addresses(path, m.addressedWrites) || m.changedSlots.some((c) => within(c, instance))) {
        const cause = m.emitter?.instance === instance && !addresses(path, m.foreignReactionWrites) ? m.emitter.lifetime : null;
        const later = causes.get(instance);
        const combined = later === undefined || later === cause ? cause : null;
        causes.set(instance, combined);
        if (combined === null) pending.delete(instance);
      }
      if (entered) absent.add(instance);
    }
  }
  return causes;
}

/**
 * readStoredSource.ts with readInputComparisonLeaf.ts:15-33: the field's assembled stored source, as the core's T2
 * sourceOf assembles it (own slot, undeclared keys, declared children, items), each leaf read through the comparison
 * leaf rule: a `null` item leaf whose field publishes no value and carries no misfit mark compares as the empty item.
 */
function readStored(state: any, id: number, misfitPaths: ReadonlySet<string>): unknown {
  const { form } = state;
  const isRecord = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
  const read = (x: number): unknown => {
    const v = form.stored[form.slot[x]];
    const kind = form.kind[x];
    if (kind === LEAF) {
      const up = form.parent[x];
      if (v !== null || up < 0 || form.kind[up] !== ARRAY) return v;
      const field = form.live[x] ? state.readField(x) : undefined;
      return field && field.value === undefined && !misfitPaths.has(field.context.dataPath) ? EMPTY_ITEM_COMPARISON : v;
    }
    if (kind === ARRAY) return form.items[x].map(read);
    if (v !== undefined && !isRecord(v)) return v;
    const byKey: Map<string, number[]> = form.tmpl[x].childByKey[form.local[x]];
    const out: Record<string, unknown> = {};
    if (isRecord(v)) for (const k of Object.keys(v)) if (!byKey.has(k) && v[k] !== undefined) out[k] = v[k];
    const m = form.inst[x];
    for (const [name, list] of byKey) {
      if (form.kind[m[list[0]]] === VIRTUAL) continue;
      let c = m[list[0]];
      for (const y of list) if (form.live[m[y]]) c = m[y];
      const value = read(c);
      if (value !== undefined) out[name] = value;
    }
    return v === undefined && Object.keys(out).length === 0 ? undefined : out;
  };
  return read(id);
}
