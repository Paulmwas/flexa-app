// In-memory stand-in for expo-sqlite's key-value store (native module not available in Jest).
jest.mock('expo-sqlite/kv-store', () => {
  const store = new Map();
  return {
    __esModule: true,
    default: {
      getItemSync: (k) => (store.has(k) ? store.get(k) : null),
      setItemSync: (k, v) => void store.set(k, v),
      removeItemSync: (k) => void store.delete(k),
      clearSync: () => void store.clear(),
    },
  };
});
