import { demoGateway, demoPapers, apiOrigin, httpGateway } from '../src/data/search';
import { ArchiveError, doiUrl, initialQuery, normalizeQuery, parsePage, parsePaper, queryKey,
  type ArchiveStorage, type Gateway, type Language, type Paper, type SearchPage, type ThemeChoice } from '../src/domain/papers';
import { createArchive } from '../src/state/archive';

function memory(): ArchiveStorage {
  const pages = new Map<string, SearchPage>();
  let saved: Paper[] = [];
  let key: string | null = null;
  let preferences: {language: Language; theme: ThemeChoice} = { language: 'en', theme: 'system' };
  return {
    async loadKey() { return key; },
    async saveKey(value) { key = value; },
    async loadPage(query) { return pages.get(queryKey(query)) ?? null; },
    async savePage(query, page) { pages.set(queryKey(query), page); },
    async loadSaved() { return saved; },
    async saveSaved(value) { saved = value; },
    async loadPreferences() { return preferences; },
    async savePreferences(language, theme) { preferences = { language, theme }; },
  };
}

test('validates bibliographic records, filters and DOI provenance', () => {
  const example = demoPapers[0];
  expect(doiUrl(example)).toMatch(/^https:\/\/doi.org\/10\./);
  expect(() => parsePaper({ ...example, doi: 'javascript:alert(1)' })).toThrow(ArchiveError);
  expect(() => parsePaper({ ...example, year: 25 })).toThrow(ArchiveError);
  expect(() => parsePaper({ ...example, summary: {} })).toThrow(ArchiveError);
  expect(() => normalizeQuery({ ...initialQuery, year: 20 })).toThrow(ArchiveError);
  expect(() => normalizeQuery({ ...initialQuery, term: 'test\tunsafe' })).toThrow(ArchiveError);
  expect(() => normalizeQuery({ ...initialQuery, page: 51 })).toThrow(ArchiveError);
  expect(() => parsePage({ items: [], total: 1, page: 1, size: 5 }, 1)).toThrow(ArchiveError);
});

test('searches bilingual metadata and paginates with filters', async () => {
  const gateway = demoGateway();
  const first = await gateway.search(initialQuery, null);
  const later = await gateway.search({ ...initialQuery, page: 2 }, null);
  expect(first.total).toBe(6);
  expect(first.items).toHaveLength(4);
  expect(later.items).toHaveLength(2);
  expect(first.items.some((paper) => paper.id === later.items[0].id)).toBe(false);
  const result = await gateway.search({ ...initialQuery, term: '  AÇIK ERİŞİM  ', language: 'tr',
    topic: 'publishing', year: 2018 }, null);
  expect(result.items.map((paper) => paper.id)).toEqual(['open-access']);
  expect(await gateway.detail(result.items[0].id, null)).toEqual(result.items[0]);
  await expect(gateway.detail('missing', null)).rejects.toMatchObject({ issue:'missing' });
});

test('ignores the results of a superseded request', async () => {
  const demo = demoGateway();
  let complete!: (value: SearchPage) => void;
  let signal: AbortSignal | undefined;
  const gateway: Gateway = { ...demo, search(query,key,transport) {
    if (query.term !== 'old') return demo.search(query,key,transport);
    signal=transport;
    return new Promise((resolve)=>{ complete=resolve; });
  }};
  const store=createArchive(gateway,memory());
  const earlier=store.getState().search({term:'old'});
  await store.getState().search({topic:'publishing',term:'open'});
  complete({items:[demoPapers[0]],total:1,page:1,size:4});
  await earlier;
  expect(signal?.aborted).toBe(true);
  expect(store.getState().page?.items.map((item)=>item.id)).toEqual(['open-access']);
});

test('restores reading list, preferences, and the last matching offline page', async () => {
  const demo=demoGateway();
  const disk=memory();
  let online=true;
  const gateway: Gateway={...demo,demo:false,async search(query,key,signal){
    if(!key) throw new ArchiveError('unauthorized');
    if(!online) throw new ArchiveError('unavailable');
    return demo.search(query,key,signal);
  }};
  let store=createArchive(gateway,disk);
  await store.getState().start();
  expect(store.getState().issue).toBe('unauthorized');
  expect(await store.getState().connect('bad')).toBe('invalid');
  expect(await store.getState().connect('a'.repeat(64))).toBeNull();
  await store.getState().preferences('tr','dark');
  const paper=store.getState().page!.items[0];
  store.getState().toggleSaved(paper);
  await Promise.resolve();
  online=false;
  store=createArchive(gateway,disk);
  await store.getState().start();
  expect(store.getState().cached).toBe(true);
  expect(store.getState().theme).toBe('dark');
  expect(store.getState().query.language).toBe('tr');
  expect(await store.getState().detail(paper.id)).toEqual(paper);
  await store.getState().disconnect();
  expect(store.getState().key).toBeNull();
  store.getState().toggleSaved(paper);
  expect(store.getState().saved).toEqual([]);
});

test('uses a bounded API origin and parses an authorized HTTP response', async () => {
  expect(() => apiOrigin('http://10.0.2.2:18792/',false)).toThrow(ArchiveError);
  expect(() => apiOrigin('https://user@example.com/',true)).toThrow(ArchiveError);
  expect(apiOrigin('http://10.0.2.2:18792/',true).hostname).toBe('10.0.2.2');
  const key='d'.repeat(64);
  const transport=jest.fn(async (url: string, options: RequestInit) => {
    expect(new URL(url).hostname).toBe('papers.example');
    expect(options.headers).toEqual({ Authorization:'Bearer '+key });
    expect(options.redirect).toBe('error');
    return { ok:true, url, async json(){
      if (url.endsWith('/session')) return {ok:true};
      if (url.includes('?')) return {items:[demoPapers[0]],total:1,page:1,size:4};
      return {paper:demoPapers[0]};
    }} as Response;
  }) as unknown as typeof fetch;
  const gateway=httpGateway(apiOrigin('https://papers.example/',false),transport);
  await gateway.verify(key);
  expect((await gateway.search(initialQuery,key)).items).toHaveLength(1);
  expect((await gateway.detail(demoPapers[0].id,key)).id).toBe(demoPapers[0].id);
  await expect(gateway.search(initialQuery,null)).rejects.toMatchObject({issue:'unauthorized'});
});
