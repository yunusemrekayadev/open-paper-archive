import { createStore } from 'zustand/vanilla';
import { ArchiveError, initialQuery, normalizeQuery, validId, validKey,
  type ArchiveStorage, type Gateway, type Issue, type Language, type Paper,
  type Query, type SearchPage, type ThemeChoice } from '../domain/papers';

interface ArchiveState {
  demo: boolean;
  started: boolean;
  key: string | null;
  theme: ThemeChoice;
  query: Query;
  page: SearchPage | null;
  saved: Paper[];
  loading: boolean;
  cached: boolean;
  issue: Issue | null;
  start: () => Promise<void>;
  search: (input?: Partial<Query>) => Promise<void>;
  detail: (id: string) => Promise<Paper>;
  connect: (key: string) => Promise<Issue | null>;
  disconnect: () => Promise<void>;
  preferences: (language: Language, theme: ThemeChoice) => Promise<void>;
  toggleSaved: (paper: Paper) => void;
}
const issueFor = (error: unknown): Issue => error instanceof ArchiveError ? error.issue : 'unavailable';

export function createArchive(gateway: Gateway, disk: ArchiveStorage) {
  let current: AbortController | null = null;
  let started: Promise<void> | null = null;
  let writes = Promise.resolve();
  let accessChange = false;
  const store = createStore<ArchiveState>((set, get) => ({
    demo: gateway.demo, started: false, key: null, theme: 'system', query: initialQuery,
    page: null, saved: [], loading: false, cached: false, issue: null,
    start() {
      return started ??= (async () => {
        const [preferences, saved, key] = await Promise.all([
          disk.loadPreferences().catch(() => ({ language: 'en', theme: 'system' }) as const),
          disk.loadSaved().catch(() => []),
          disk.loadKey().catch(() => null),
        ]);
        set({ started: true, saved, key, theme: preferences.theme,
          query: { ...initialQuery, language: preferences.language } });
        await get().search();
      })();
    },
    async search(input = {}) {
      current?.abort();
      const active = new AbortController();
      current = active;
      const stillCurrent = () => current === active;
      const { query: previous, key } = get();
      let query: Query;
      try {
        query = normalizeQuery({ ...previous, page: 1, ...input });
      } catch (error) {
        set({ issue: issueFor(error), loading: false });
        return;
      }
      set({ query, loading: true, issue: null, cached: false, page: null });
      try {
        const page = await gateway.search(query, key, active.signal);
        if (stillCurrent()) set({ page, loading: false });
        void disk.savePage(query, page).catch(() => {});
      } catch (error) {
        if (!stillCurrent()) return;
        const fallback = await disk.loadPage(query).catch(() => null);
        if (stillCurrent()) set({ page: fallback, cached: fallback !== null,
          issue: fallback === null ? issueFor(error) : null, loading: false });
      }
    },
    async detail(id) {
      if (!validId(id)) throw new ArchiveError('missing');
      const local = get().saved.find((paper) => paper.id === id) ?? get().page?.items.find((paper) => paper.id === id);
      return local ?? gateway.detail(id, get().key);
    },
    async connect(value) {
      const key = value.trim();
      if (!validKey(key)) return 'invalid';
      if (accessChange) return 'unavailable';
      accessChange = true;
      try {
        await gateway.verify(key);
        await disk.saveKey(key);
        set({ key });
        await get().search();
        return null;
      } catch (error) {
        return issueFor(error);
      } finally {
        accessChange = false;
      }
    },
    async disconnect() {
      if (accessChange) throw new ArchiveError('unavailable');
      accessChange = true;
      try {
        await disk.saveKey(null);
        set({ key: null });
        await get().search();
      } finally {
        accessChange = false;
      }
    },
    async preferences(language, theme) {
      const previous = get().query;
      set({ theme });
      const saved = writes.then(() => disk.savePreferences(language, theme));
      writes = saved.catch(() => {});
      if (language !== previous.language) await get().search({ language });
      await saved;
    },
    toggleSaved(paper) {
      const saved = get().saved;
      const next = saved.some((item) => item.id === paper.id) ? saved.filter((item) => item.id !== paper.id) :
        [paper, ...saved].slice(0, 100);
      set({ saved: next });
      writes = writes.then(() => disk.saveSaved(next)).catch(() => {});
    },
  }));
  return store;
}
