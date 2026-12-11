// Loaded by `node --import tsx --import <this file>`: registers hook.mjs after tsx, so it runs first in the chain.
import { register } from 'node:module';
register('./hook.mjs', import.meta.url);
