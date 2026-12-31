import { createContext } from "react";

export type NameContextValue = {
  /** null until the browser has been read; "" when nobody is chosen on this device. */
  me: string | null;
  recent: string[];
  setMe: (name: string) => void;
  forget: () => void;
};

export const NameContext = createContext<NameContextValue | null>(null);
