import type { Connection } from '../constants/connection';
import type { Proposal } from './proposal';

/** What a value that a rule gives has to do with what stood at its address, as far as the writes above it tell. */
export interface Standing {
  /** The objects of the proposal that replace nothing (`Proposal.fresh`). */
  readonly fresh?: Proposal['fresh'];
  /** How the container around the address relates to what stood there. */
  readonly connection: Connection;
  /** Whether the value is what the field shows whole with a part of it changed (`NodeEdit.isEdited`), which replaces nothing. */
  readonly isEdited?: boolean;
}
