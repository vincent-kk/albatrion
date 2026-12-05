import type { CellFixture, InputKind } from '../types';
import { actCells } from './actCells';
import { blurCells } from './blurCells';
import { builtinControlledCells } from './builtinControlledCells';
import { compositionCells } from './compositionCells';
import { controlCells } from './controlCells';
import { reactionCells } from './reactionCells';
import { textCells } from './textCells';

/** Both drivers consume these cells through the story's browser interface. */
export const fixtures: readonly CellFixture[] = [
  ...(['uncontrolled', 'controlled'] satisfies InputKind[]).flatMap((kind) => [
    ...textCells(kind),
    ...compositionCells(kind),
    ...controlCells(kind),
    ...reactionCells(kind),
    ...actCells(kind),
    ...blurCells(kind),
  ]),
  ...builtinControlledCells(),
];
