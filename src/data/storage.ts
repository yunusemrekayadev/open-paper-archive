import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { parsePage, parsePaper, queryKey, type ArchiveStorage, type Language, type Paper,
  type Query, type SearchPage, type ThemeChoice } from '../domain/papers';

const savedKey = 'papers.saved.v1';
const preferencesKey = 'papers.preferences.v1';

export function storage(scope: string): ArchiveStorage {
  const cacheKey = 'papers.pages.v1:' + scope;
  const vault = 'papers.access.' + scope.replace(/[^a-zA-Z0-9._-]/g, '_');
  let writes = Promise.resolve();

  async function readCache(): Promise<{key: string; page: unknown}[]> {
    const text = await AsyncStorage.getItem(cacheKey);
    if (!text || text.length > 360000) return [];
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value.slice(0, 12) : [];
  }

  return {
    loadKey: () => SecureStore.getItemAsync(vault),
    saveKey: (key) => key ? SecureStore.setItemAsync(vault, key, {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    }) : SecureStore.deleteItemAsync(vault),
    async loadPage(query) {
      const entry = (await readCache()).find((row) => row?.key === queryKey(query));
      return entry ? parsePage(entry.page, query.page) : null;
    },
    savePage(query: Query, page: SearchPage) {
      const key = queryKey(query);
      const next = writes.then(async () => {
        const previous = await readCache();
        await AsyncStorage.setItem(cacheKey, JSON.stringify([{key,page},
          ...previous.filter((entry) => entry?.key !== key)].slice(0, 12)));
      });
      writes = next.catch(() => {});
      return next;
    },
    async loadSaved() {
      const source = await AsyncStorage.getItem(savedKey);
      if (!source || source.length > 400000) return [];
      const value: unknown = JSON.parse(source);
      return Array.isArray(value) ? value.slice(0, 100).map(parsePaper) : [];
    },
    saveSaved: (items: Paper[]) => AsyncStorage.setItem(savedKey, JSON.stringify(items.slice(0, 100))),
    async loadPreferences() {
      const value = JSON.parse((await AsyncStorage.getItem(preferencesKey)) ?? '{}') as {
        language?: Language; theme?: ThemeChoice;
      };
      return { language: value.language === 'tr' ? 'tr' : 'en',
        theme: value.theme === 'light' || value.theme === 'dark' ? value.theme : 'system' };
    },
    savePreferences: (language, theme) =>
      AsyncStorage.setItem(preferencesKey, JSON.stringify({ language, theme })),
  };
}
