type Listener = () => void;

const listeners = new Set<Listener>();

export function subscribeCategoryChanges(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyCategoryChanges(): void {
  for (const listener of listeners) {
    listener();
  }
}
