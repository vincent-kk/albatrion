import type { PropertyDeclaration } from '../../../blueprint';
import type { BoundDerived } from './boundDerived';
import type { BoundFlag } from './boundFlag';
import type { BoundGate } from './boundGate';

/** One bound equation contributing selection, a held-formula reading or a presentation flag. */
export type Equation =
  | {
      /** Condition register. */
      readonly kind: 'gate';
      /** Bound invocation and compiled inputs. */
      readonly rule: BoundGate;
      /** Addresses of the fields that can change when the register changes. */
      readonly targets: ReadonlySet<string>;
      /** A projected facet outside the value addresses can consume this decision. */
      readonly hasUnlistedProjectionTargets?: true;
      /** First affected target's authored contribution for occurrence reports. */
      readonly reportingDeclaration: PropertyDeclaration;
      /** Direct targets whose raw channel can change with the register. */
      readonly rawTargets: ReadonlySet<string>;
      /** Fields whose selected type can change admission of their descendants. */
      readonly typeTargets: ReadonlySet<string>;
      /** Hosts whose selected votes can change descendant admission. */
      readonly strategyTargets?: ReadonlySet<string>;
      /** Addresses with liveness, interpreted-source or output effects. */
      readonly readingTargets: ReadonlySet<string>;
      /** Addresses where a default key can be selected or suppressed. */
      readonly defaultTargets: ReadonlySet<string>;
    }
  | {
      /** Formula register. */
      readonly kind: 'derived';
      /** Bound formula and its authored watch dependencies. */
      readonly rule: BoundDerived;
      /** The field whose raw source a proposal may replace. */
      readonly targets: ReadonlySet<string>;
    }
  | {
      /** Presentation flag register: a sink that no other equation reads. */
      readonly kind: 'flag';
      /** Bound expression at its host. */
      readonly rule: BoundFlag;
      /** Fields whose flags combine the result; none of them is projected from it. */
      readonly targets: ReadonlySet<string>;
    };

/** An authored formula in the canonical occurrence order. */
export type DerivedEquation = Extract<Equation, { kind: 'derived' }>;
