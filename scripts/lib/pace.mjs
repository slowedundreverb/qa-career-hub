// One caller at a time, `gap` ms apart, so a shared host never gets a burst from us.
export function paced(gap) {
  let queue = Promise.resolve();
  return () => (queue = queue.then(() => new Promise(resolve => setTimeout(resolve, gap))));
}
