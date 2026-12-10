export const topics = ['computing', 'data', 'publishing'] as const;
export type Topic = (typeof topics)[number];
export type Language = 'en' | 'tr';
export type ThemeChoice = 'system' | 'light' | 'dark';
export type Issue = 'invalid' | 'unauthorized' | 'unavailable' | 'missing';
export class ArchiveError extends Error {
  constructor(readonly issue: Issue) {
    super(issue);
    this.name = 'ArchiveError';
  }
}
export type Bilingual = Record<Language, string>;
export interface Paper {
  id: string;
  title: Bilingual;
  summary: Bilingual;
  authors: string;
  year: number;
  topic: Topic;
  doi: string;
}
export interface Query {
  term: string;
  language: Language;
  topic: Topic | '';
  year: number | null;
  page: number;
}
export interface SearchPage {
  items: Paper[];
  total: number;
  page: number;
  size: number;
}
export const initialQuery: Query = { term: '', language: 'en', topic: '', year: null, page: 1 };
export const validKey = (key: string) => /^[0-9a-f]{64}$/.test(key);
export const validId = (id: string) => /^[a-z][a-z0-9-]{1,70}$/.test(id);
export const doiUrl = (paper: Paper) => new URL(paper.doi, 'https://doi.org/').href;

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ArchiveError('invalid');
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new ArchiveError('invalid');
  return value;
}
function bilingual(value: unknown, max: number): Bilingual {
  const pair = object(value);
  return { en: text(pair.en, max), tr: text(pair.tr, max) };
}
export function parsePaper(value: unknown): Paper {
  const input = object(value);
  const id = text(input.id, 71);
  const doi = text(input.doi, 180);
  if (!validId(id) || !/^10\.\d{4,9}\/[a-z0-9._;()/+-]+$/i.test(doi) ||
      typeof input.year !== 'number' || !Number.isInteger(input.year) ||
      input.year < 1900 || input.year > 2099 || !topics.includes(input.topic as Topic)) {
    throw new ArchiveError('invalid');
  }
  return { id, doi, year: input.year, topic: input.topic as Topic,
    title: bilingual(input.title, 300), summary: bilingual(input.summary, 1500),
    authors: text(input.authors, 300) };
}
export function parsePage(value: unknown, page: number): SearchPage {
  const data = object(value);
  if (!Array.isArray(data.items) || typeof data.total !== 'number' ||
      !Number.isSafeInteger(data.total) || data.total < 0 || data.page !== page ||
      data.size !== 4 || data.items.length > 4 || data.items.length > data.total) {
    throw new ArchiveError('invalid');
  }
  return { items: data.items.map(parsePaper), total: data.total, page, size: 4 };
}
export function normalizeQuery(query: Query): Query {
  const term = query.term.trim().normalize('NFC');
  if (term.length > 120 || /[\p{Cc}\p{Cf}]/u.test(term) ||
      (query.language !== 'en' && query.language !== 'tr') ||
      (query.topic && !topics.includes(query.topic)) ||
      (query.year !== null && (!Number.isInteger(query.year) || query.year < 1900 || query.year > 2099)) ||
      !Number.isInteger(query.page) || query.page < 1 || query.page > 50) {
    throw new ArchiveError('invalid');
  }
  return { ...query, term };
}
export const queryKey = (query: Query) =>
  JSON.stringify([query.language, query.term, query.topic, query.year, query.page]);

export interface Gateway {
  demo: boolean;
  verify(key: string): Promise<void>;
  search(query: Query, key: string | null, signal?: AbortSignal): Promise<SearchPage>;
  detail(id: string, key: string | null): Promise<Paper>;
}
export interface ArchiveStorage {
  loadKey(): Promise<string | null>;
  saveKey(key: string | null): Promise<void>;
  loadPage(query: Query): Promise<SearchPage | null>;
  savePage(query: Query, page: SearchPage): Promise<void>;
  loadSaved(): Promise<Paper[]>;
  saveSaved(items: Paper[]): Promise<void>;
  loadPreferences(): Promise<{language: Language; theme: ThemeChoice}>;
  savePreferences(language: Language, theme: ThemeChoice): Promise<void>;
}
