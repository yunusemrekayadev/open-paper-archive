import dataset from '../../fixtures/papers.json';
import { ArchiveError, normalizeQuery, parsePage, parsePaper, validId,
  type Gateway, type Paper } from '../domain/papers';

export const demoPapers = dataset.map(parsePaper);

export function demoGateway(papers: Paper[] = demoPapers): Gateway {
  return {
    demo: true,
    async verify() {},
    async search(raw) {
      const input = normalizeQuery(raw);
      const locale = input.language;
      const term = input.term.toLocaleLowerCase(locale);
      const terms = term ? term.split(/\s+/) : [];
      const matches = papers.filter((paper) => {
        const content = [...Object.values(paper.title), ...Object.values(paper.summary), paper.authors]
          .join(' ').toLocaleLowerCase(locale);
        return (!input.topic || paper.topic === input.topic) &&
          (!input.year || paper.year === input.year) && terms.every((part) => content.includes(part));
      }).sort((a, b) => b.year - a.year || a.id.localeCompare(b.id));
      const offset = (input.page - 1) * 4;
      return { items: matches.slice(offset, offset + 4), total: matches.length, page: input.page, size: 4 };
    },
    async detail(id) {
      const paper = papers.find((entry) => entry.id === id);
      if (!paper) throw new ArchiveError('missing');
      return paper;
    },
  };
}

export function apiOrigin(value: string, debug: boolean): URL {
  const origin = new URL(value);
  if (origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash ||
      (origin.protocol !== 'https:' && !(debug && origin.protocol === 'http:' &&
        ['127.0.0.1', 'localhost', '10.0.2.2'].includes(origin.hostname)))) throw new ArchiveError('invalid');
  return origin;
}

export function httpGateway(origin: URL, transport: typeof fetch = fetch): Gateway {
  async function get(path: string, key: string | null, outer?: AbortSignal): Promise<unknown> {
    if (!key) throw new ArchiveError('unauthorized');
    const controller = new AbortController();
    const cancel = () => controller.abort();
    if (outer?.aborted) cancel();
    outer?.addEventListener('abort', cancel, { once: true });
    const timeout = setTimeout(cancel, 8500);
    try {
      const response = await transport(new URL(path, origin).href, {
        headers: { Authorization: 'Bearer ' + key },
        signal: controller.signal,
        redirect: 'error',
      });
      if (response.url && new URL(response.url).origin !== origin.origin) throw new ArchiveError('unavailable');
      if (!response.ok) throw new ArchiveError(response.status === 401 ? 'unauthorized' :
        response.status === 404 ? 'missing' : response.status === 400 ? 'invalid' : 'unavailable');
      const data: unknown = await response.json();
      return data;
    } catch (error) {
      if (error instanceof ArchiveError) throw error;
      throw new ArchiveError('unavailable');
    } finally {
      clearTimeout(timeout);
      outer?.removeEventListener('abort', cancel);
    }
  }
  return {
    demo: false,
    async verify(key) {
      const result = await get('v1/session', key);
      if ((result as { ok?: unknown } | null)?.ok !== true) throw new ArchiveError('invalid');
    },
    async search(raw, key, signal) {
      const input = normalizeQuery(raw);
      const params = new URLSearchParams({ q: input.term, language: input.language,
        topic: input.topic, year: input.year?.toString() ?? '', page: input.page.toString() });
      return parsePage(await get('v1/papers?' + params.toString(), key, signal), input.page);
    },
    async detail(id, key) {
      if (!validId(id)) throw new ArchiveError('missing');
      const value = await get('v1/papers/' + id, key);
      const paper = parsePaper((value as { paper?: unknown } | null)?.paper);
      if (paper.id !== id) throw new ArchiveError('invalid');
      return paper;
    },
  };
}
