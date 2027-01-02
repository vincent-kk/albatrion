/**
 * How many selections of an address, how many standings of its declarations, how many results of their merge and how many facts of
 * the rows that are not there are kept without asking when they were used (`InputMemo`). Flags that turn one by one reach a new combination with every input, and each answer holds every declaration of
 * the address. A higher limit saves only the walk for a combination that returns later than after two inputs.
 */
export const ANSWERS_LIMIT = 64;
