export function createCircuitBreaker({ failureThreshold = 5, resetTimeoutMs = 30_000, now = () => Date.now(), shouldTrip = () => true } = {}) {
  let state = 'CLOSED';
  let failures = 0;
  let openedAt = 0;
  let probeInFlight = false;
  return {
    get state() {
      if (state === 'OPEN' && now() - openedAt >= resetTimeoutMs) state = 'HALF_OPEN';
      return state;
    },
    async execute(operation) {
      const current = this.state;
      if (current === 'OPEN' || (current === 'HALF_OPEN' && probeInFlight)) {
        const error = new Error('Circuit breaker is not accepting requests.');
        error.code = 'CIRCUIT_OPEN';
        throw error;
      }
      if (current === 'HALF_OPEN') probeInFlight = true;
      try {
        const result = await operation();
        failures = 0;
        state = 'CLOSED';
        return result;
      } catch (error) {
        if (shouldTrip(error)) {
          failures += 1;
          if (current === 'HALF_OPEN' || failures >= failureThreshold) {
            state = 'OPEN';
            openedAt = now();
          }
        } else if (current === 'HALF_OPEN') {
          // A definitive 4xx proves connectivity. It should not keep the breaker half-open.
          state = 'CLOSED';
          failures = 0;
        }
        throw error;
      } finally {
        if (current === 'HALF_OPEN') probeInFlight = false;
      }
    }
  };
}

export function createBulkhead({ maxConcurrent = 5, maxQueue = 20 } = {}) {
  let active = 0;
  const queue = [];
  const drain = () => {
    while (active < maxConcurrent && queue.length) {
      const item = queue.shift();
      active += 1;
      Promise.resolve().then(item.operation).then(item.resolve, item.reject).finally(() => {
        active -= 1;
        drain();
      });
    }
  };
  return {
    run(operation) {
      if (active >= maxConcurrent && queue.length >= maxQueue) {
        const error = new Error('Concurrency capacity exhausted.');
        error.code = 'BULKHEAD_FULL';
        return Promise.reject(error);
      }
      return new Promise((resolve, reject) => { queue.push({ operation, resolve, reject }); drain(); });
    },
    get active() { return active; },
    get queued() { return queue.length; }
  };
}
