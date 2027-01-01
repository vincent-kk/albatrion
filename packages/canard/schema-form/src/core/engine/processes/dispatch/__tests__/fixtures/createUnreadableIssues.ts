/**
 * Create an external error list whose entry cannot be read once it is broken. Handing the list over reads only its
 * length, so the failure belongs to the rebuild of the root's list alone.
 * @param onRead - Called in place of the read of the entry; it throws the failure.
 * @returns The list, and the switch that makes it unreadable.
 */
export const createUnreadableIssues = (onRead: () => never) => {
  let isBroken = false;
  const issues = new Proxy([{ dataPath: '', message: 'bad' }], {
    get: (target, key, receiver) =>
      isBroken && key === '0' ? onRead() : Reflect.get(target, key, receiver),
  });
  return {
    issues,
    breakList: () => {
      isBroken = true;
    },
  };
};
