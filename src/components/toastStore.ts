type Toast = { id: number; message: string };
type Listener = () => void;

// A tiny external store so non-React code (the react-query MutationCache) can push toasts.
const state: { toasts: Toast[]; listeners: Set<Listener>; nextId: number } = {
  toasts: [],
  listeners: new Set(),
  nextId: 1,
};
const emit = (): void => state.listeners.forEach((l) => l());
export const EMPTY_TOASTS: Toast[] = [];

export const useToastStore = {
  getState: () => ({
    push(message: string): void {
      state.toasts = [...state.toasts, { id: state.nextId++, message }];
      emit();
    },
    dismiss(id: number): void {
      state.toasts = state.toasts.filter((t) => t.id !== id);
      emit();
    },
  }),
  subscribe(listener: Listener): () => void {
    state.listeners.add(listener);
    return () => state.listeners.delete(listener);
  },
  snapshot: (): Toast[] => state.toasts,
};
