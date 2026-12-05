import type { AttachmentRecipes } from './collectAttachments';

/** Field-scoped recipes release with the row that owns their declarations. */
export const fieldAttachmentRecipes = new WeakMap<object, AttachmentRecipes>();
