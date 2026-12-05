/**
 * Group real keyboard RPCs before delivering their pending animation callbacks.
 * @param browserWindow - The Vitest iframe, scoped to one burst of interactions.
 * @returns A release function that runs the pending callbacks on the next native frame.
 */
export function holdFrames(browserWindow: Window): () => Promise<void> {
  const request = browserWindow.requestAnimationFrame;
  const cancel = browserWindow.cancelAnimationFrame;
  const pending = new Map<number, FrameRequestCallback>();
  let nextId = -1;
  browserWindow.requestAnimationFrame = (callback) => {
    const id = nextId--;
    pending.set(id, callback);
    return id;
  };
  browserWindow.cancelAnimationFrame = (id) => {
    if (id < 0) pending.delete(id);
    else cancel.call(browserWindow, id);
  };
  return () =>
    new Promise<void>((resolve) => {
      request.call(browserWindow, (time) => {
        browserWindow.requestAnimationFrame = request;
        browserWindow.cancelAnimationFrame = cancel;
        try {
          for (const [id, callback] of pending) {
            pending.delete(id);
            callback(time);
          }
        } finally {
          resolve();
        }
      });
    });
}
