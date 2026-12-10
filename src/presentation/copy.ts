import type { Language } from '../domain/papers';

const en = {
  app: 'Open Paper Archive', search: 'Explore', saved: 'Reading list', settings: 'Settings',
  heading: 'Open research', description: 'Find open-access papers in English or Turkish.',
  placeholder: 'Search titles, summaries, or authors', submit: 'Search', all: 'All topics',
  computing: 'Computing', data: 'Research data', publishing: 'Publishing',
  year: 'Publication year', anyYear: 'Any year', results: 'Results', loading: 'Searching the archive',
  offline: 'Saved results', offlineNote: 'Showing the last saved results for this search.',
  empty: 'No papers match this search.', next: 'Next page', previous: 'Previous page',
  add: 'Save to reading list', remove: 'Remove from reading list', noSaved: 'Saved papers appear here.',
  summary: 'Archive summary', source: 'Read open-access article', back: 'Back',
  invalid: 'Check the search filters or the archive key.', unauthorized: 'Connect to the archive in Settings.',
  unavailable: 'The archive is unavailable. Try again or open your reading list.',
  missing: 'This paper is unavailable.', locale: 'Language', theme: 'Appearance',
  light: 'Light', dark: 'Dark', system: 'System', access: 'Archive connection',
  key: 'Archive access key', connect: 'Connect', connected: 'Connected', disconnect: 'Disconnect',
  demo: 'Sample collection', demoHelp: 'Explore six open-access papers without a server.',
  tryAgain: 'Try again', article: 'Article details', doi: 'DOI', connectionError: 'Check the configured archive URL.',
};
const tr: typeof en = {
  app: 'Açık Makale Arşivi', search: 'Keşfet', saved: 'Okuma listesi', settings: 'Ayarlar',
  heading: 'Açık araştırma', description: 'Açık erişimli makaleleri Türkçe veya İngilizce bulun.',
  placeholder: 'Başlık, özet veya yazar ara', submit: 'Ara', all: 'Tüm konular',
  computing: 'Bilişim', data: 'Araştırma verileri', publishing: 'Yayıncılık',
  year: 'Yayın yılı', anyYear: 'Tüm yıllar', results: 'Sonuçlar', loading: 'Arşiv aranıyor',
  offline: 'Kayıtlı sonuçlar', offlineNote: 'Bu aramanın son kayıtlı sonuçları gösteriliyor.',
  empty: 'Bu aramayla eşleşen makale yok.', next: 'Sonraki sayfa', previous: 'Önceki sayfa',
  add: 'Okuma listesine kaydet', remove: 'Okuma listesinden kaldır', noSaved: 'Kaydedilen makaleler burada görünür.',
  summary: 'Arşiv özeti', source: 'Açık erişimli makaleyi oku', back: 'Geri',
  invalid: 'Arama filtrelerini veya arşiv anahtarını kontrol edin.', unauthorized: "Ayarlar'dan arşive bağlanın.",
  unavailable: 'Arşive ulaşılamıyor. Tekrar deneyin veya okuma listenizi açın.',
  missing: 'Bu makaleye ulaşılamıyor.', locale: 'Dil', theme: 'Görünüm',
  light: 'Açık', dark: 'Koyu', system: 'Sistem', access: 'Arşiv bağlantısı',
  key: 'Arşiv erişim anahtarı', connect: 'Bağlan', connected: 'Bağlandı', disconnect: 'Bağlantıyı kes',
  demo: 'Örnek koleksiyon', demoHelp: 'Sunucuya bağlanmadan altı açık erişimli makaleyi inceleyin.',
  tryAgain: 'Tekrar dene', article: 'Makale ayrıntıları', doi: 'DOI', connectionError: 'Arşiv bağlantı adresini kontrol edin.',
};
export const wording = (language: Language) => language === 'tr' ? tr : en;
