import { clone } from '@winglet/common-utils/object';

import { blueprintCacheDomain } from '@/schema-form/app/cache';
import { buildFieldNodeTree, mountFieldNode } from '@/schema-form/core';
import {
  isRenderAtomic,
  isRenderTerminal,
} from '@/schema-form/helpers/schemaIdentity';
import { FORM_ERROR_ORIGIN_LOAD } from '@/schema-form/constants/formError';

import type { RootLoad, RootLoadProps } from '../type';
import { applyFormErrors } from './applyFormErrors';

/**
 * Build a speculative root; prepared current loads deliver even while effects are disconnected.
 * @param props - Committed Form props; a current input-map error prevents construction, otherwise the default value is cloned before building.
 * @param reporter - Instance reporter that receives prepared current load reports; may be absent.
 * @param mount - Mount the built tree now; `false` leaves mounting and the initial errors to a reset that first adopts the previous tree.
 * @returns The load; a construction, mount or initial-error failure is kept in `error` instead of thrown, the first one kept, and the initial errors still reach a root that a failed mount left in place.
 */
export const createRootLoad = (
  props: RootLoadProps,
  reporter: RootLoad['reporter'],
  mount = true,
): RootLoad => {
  const load: RootLoad = {
    props,
    records: [],
    isPrepared: false,
    reporter,
    warningScope: reporter?.warningScope,
  };
  if (props.inputMapError || props.errorVisibilityError) {
    load.error = props.inputMapError ?? props.errorVisibilityError;
    return load;
  }
  try {
    load.root = buildFieldNodeTree({
      ...props,
      cache: blueprintCacheDomain.cache,
      defaultValue: clone(props.defaultValue),
      isTerminal: isRenderTerminal,
      isAtomic: isRenderAtomic,
      errorReporter: {
        hasConsumer: () =>
          !load.isRetired &&
          (reporter?.hasConsumer() ?? process.env.NODE_ENV !== 'production'),
        report: (record) => {
          if (load.isRetired) return;
          if (load.isPrepared) {
            if (reporter && load.root) reporter.root = load.root;
            reporter?.report(record);
          } else {
            load.records.push(record);
            (load.recordScopes ??= new WeakMap()).set(record, {
              root: load.root,
              warningScope: reporter?.warningScope,
            });
          }
        },
      },
      onChange: (value) => {
        if (load.isPrepared && !load.isRetired) load.props.onChange?.(value);
      },
      onStateChange: () => {
        if (load.isPrepared && !load.isRetired && load.root)
          load.props.onStateChange?.(load.root.globalState);
      },
    });
    if (mount)
      mountFieldNode(load.root, undefined, undefined, {
        deferValidation: true,
      });
  } catch (error) {
    load.error = error;
  }
  if (mount && load.root && props.errors?.length)
    try {
      applyFormErrors(load.root, props.errors, undefined, FORM_ERROR_ORIGIN_LOAD);
    } catch (error) {
      load.error ??= error;
    }
  return load;
};
