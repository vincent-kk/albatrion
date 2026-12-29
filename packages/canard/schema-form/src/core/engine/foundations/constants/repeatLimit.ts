/**
 * How many declarations one stage of opening a form may lay out again in combinations that bring nothing new. A definition
 * that refers to itself under several conditions can meet itself in ever new combinations. Time and memory follow the
 * declarations in them, about 0.1 ms and 30 KB each, and not the number of combinations: a form at the limit opens in some
 * seconds with 1 GB.
 */
export const REPEAT_LIMIT = 30_000;

/**
 * How many questions about the order of two declarations take as much memory as one declaration. Where several ways bring the
 * same declarations, the place answers one for every two of them whose order the conditions change.
 */
export const QUESTIONS_PER_DECLARATION = 4;
