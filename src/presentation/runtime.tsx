import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useStore } from 'zustand';
import { apiOrigin, demoGateway, httpGateway } from '../data/search';
import { storage } from '../data/storage';
import { ArchiveError, type Gateway } from '../domain/papers';
import { createArchive } from '../state/archive';
import { wording } from './copy';

type Store = ReturnType<typeof createArchive>;
const Context = createContext<Store | null>(null);
const unavailable: Gateway = {
  demo: false,
  async verify() { throw new ArchiveError('unavailable'); },
  async search() { throw new ArchiveError('unavailable'); },
  async detail() { throw new ArchiveError('unavailable'); },
};

export function productionStore() {
  const address = process.env.EXPO_PUBLIC_PAPERS_API_URL;
  if (!address) return createArchive(demoGateway(), storage('demo'));
  try {
    const origin = apiOrigin(address, __DEV__);
    return createArchive(httpGateway(origin), storage(origin.origin));
  } catch {
    return createArchive(unavailable, storage('invalid-origin'));
  }
}

export function ArchiveProvider({ children, store }: { children: ReactNode; store: Store }) {
  useEffect(() => { void store.getState().start(); }, [store]);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function useArchive<T>(select: (state: ReturnType<Store['getState']>) => T): T {
  const store = useContext(Context);
  if (!store) throw new Error('Archive provider is required.');
  return useStore(store, select);
}

const light = { paper: '#f7f4ec', card: '#fffdf7', ink: '#211c28', muted: '#554b5a',
  line: '#ded4df', accent: '#713851', onAccent: '#ffffff', soft: '#eedce4', faint: '#eae2d6' };
const dark = { paper: '#201a24', card: '#2c2431', ink: '#fbf2f6', muted: '#d8c5d4',
  line: '#5d4d60', accent: '#f2b6cf', onAccent: '#442035', soft: '#51334a', faint: '#382e3b' };
export function useAppearance() {
  const language = useArchive((state) => state.query.language);
  const theme = useArchive((state) => state.theme);
  const system = useColorScheme();
  const isDark = theme === 'dark' || theme === 'system' && system === 'dark';
  return { language, l: wording(language), colors: isDark ? dark : light, isDark };
}
