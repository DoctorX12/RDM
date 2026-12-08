// Small asynchronous IndexedDB test double: exercises request/transaction completion.
export function fakeIndexedDB(records = {}) {
  return {
    open() {
      const request = {};
      queueMicrotask(() => {
        request.result = {
          createObjectStore() {},
          transaction() {
            const tx = {};
            const pending = [];
            tx.objectStore = () => ({
              get(key) {
                const r = {};
                pending.push(() => { r.result = structuredClone(records[key]); r.onsuccess?.(); });
                return r;
              },
              put(value, key) { pending.push(() => { records[key] = structuredClone(value); }); },
            });
            queueMicrotask(() => { pending.forEach(f => f()); tx.oncomplete?.(); });
            return tx;
          },
        };
        request.onupgradeneeded?.();
        request.onsuccess?.();
      });
      return request;
    },
  };
}
