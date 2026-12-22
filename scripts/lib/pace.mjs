// One caller at a time, `gap` ms apart: for hosts that answer 429 to bursts from one address.
export function paced(gap) {
  let queue = Promise.resolve();
  return () => (queue = queue.then(() => new Promise(resolve => setTimeout(resolve, gap))));
}
