/**
 * How many different standings of an address, and how many sets of answers that lead to them, are kept for certain; at most twice as
 * many are held. Flags that turn one by one reach a new combination with every input, and each holds every declaration of the
 * address. What was forgotten is walked again and equal in content, so a limit costs time where the rows of a list have more
 * combinations at once.
 */
export const STANDINGS_LIMIT = 64;
