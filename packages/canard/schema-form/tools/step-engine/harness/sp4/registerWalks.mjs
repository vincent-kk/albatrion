// Runs after the route and tsx loaders. The load hook instruments their actual resolved JavaScript.
import { register } from 'node:module';

register('./walks.mjs', import.meta.url);
