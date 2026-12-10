# Open Paper Archive

A React Native archive for researchers who search in English and Turkish. Browse a collection of open-access papers, filter by topic and publication year, and save a reading list for offline use.

[![Open Paper Archive CI](https://github.com/yunusemrekayadev/open-paper-archive/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/yunusemrekayadev/open-paper-archive/actions/workflows/ci.yml)

## Screenshots

| Explore | Paper details |
| --- | --- |
| ![Bilingual paper search and filters](docs/screenshots/explore.png) | ![Paper summary, source and reading-list controls](docs/screenshots/paper.png) |

## Features

- Search bilingual titles and archive summaries or search by author.
- Combine a query with a topic and publication year, then page through the results.
- Read paper details and open the publisher source through its DOI.
- Keep a reading list and revisit recently cached result pages offline.
- Switch between English and Turkish and between light, dark, and system appearance.

## Technology decisions

| Technology | Purpose |
| --- | --- |
| React Native 0.88, Expo SDK 58, TypeScript | Share native screens, responsive layout, accessible touch targets and dynamic type, and platform appearance settings. |
| Expo Router and Zustand | Keep routes addressable and separate screen rendering from search, filters, pagination, and asynchronous request state. |
| OpenSearch | Apply the English and Turkish analyzers to separate language fields. Weight the selected language, combine filters declaratively, and use a stable relevance/year/ID sort. |
| S3 and AWS SDK | Keep publisher metadata, archive-written bilingual summaries, and the source manifest in private object storage. |
| SecureStore and AsyncStorage | Keep the archive key in OS-backed encrypted storage. Store public record metadata, reading-list entries, result pages, and preferences locally. |
| Node.js, Docker, GitHub Actions | Isolate the mobile app from storage credentials and verify the replacement-index flow with real OpenSearch and S3-compatible storage. |

## Architecture

```mermaid
flowchart LR
  UI["Expo Router screens"] --> State["Zustand archive store"]
  State --> Gateway["Typed search and detail adapter"]
  State --> Device["Local result cache and reading list"]
  State --> Keys["OS secure storage"]
  Gateway --> API["Authenticated HTTP API"]
  API --> Alias["OpenSearch read alias"]
  Importer["Rebuild CLI"] --> S3["Private S3 manifest and records"]
  Importer --> Index["Versioned OpenSearch index"]
  Alias --> Index
```

```mermaid
erDiagram
  S3_MANIFEST ||--|{ S3_RECORD : lists
  S3_RECORD ||--o{ SEARCH_DOCUMENT : materializes
  SEARCH_ALIAS ||--|| ACTIVE_INDEX : points_to
  ACTIVE_INDEX ||--|{ SEARCH_DOCUMENT : contains
  S3_RECORD {
    string id PK
    string doi
    object title "English and Turkish"
    object summary "English and Turkish"
    string authors
    int year
    string topic
  }
  SEARCH_DOCUMENT {
    string id PK
    text titleEn "English analyzer"
    text summaryEn "English analyzer"
    text titleTr "Turkish analyzer"
    text summaryTr "Turkish analyzer"
    integer year
    keyword topic
  }
```

The reindexer validates every record referenced by `manifest.json`, creates a versioned replacement, checks each bulk response, refreshes the index, and verifies the document count. One alias operation switches traffic to the replacement. Failed validation leaves the previous index active. Previous index versions are kept for rollback. Remove unused versions through your retention process. Publish a stable manifest and source set during a rebuild.

The demo contains six real publications. English titles, authors, and DOI references identify the originals. The archive supplies Turkish titles and bilingual summaries. Each record links to its publisher. [Expo SDK documentation](https://docs.expo.dev/versions/v58.0.0/) · [OpenSearch Turkish analyzer](https://docs.opensearch.org/latest/analyzers/language-analyzers/turkish/) · [OpenSearch aliases](https://docs.opensearch.org/latest/im-plugin/index-alias/)

## Project structure

```text
open-paper-archive/
├── .github/workflows/ci.yml
├── backend/
│   ├── archive.mjs
│   ├── archive.test.mjs
│   ├── compose.yml
│   ├── server.mjs
│   └── setup.mjs
├── fixtures/papers.json
├── src/
│   ├── app/
│   ├── data/
│   ├── domain/
│   ├── presentation/
│   └── state/
├── tests/
├── app.json
└── package.json
```

## Run the demo

Use Node.js 24 with Android Studio and an emulator, or Xcode and a simulator on macOS.

```sh
npm ci
npm run android
```

The default build loads the sample collection. Search for **reproducible**, change the language in Settings and search for **açık erişim**, or filter to Publishing and 2018. Save a paper and reopen it from the reading list.

## Run OpenSearch and the S3 fixture

```sh
npm --prefix backend ci
node backend/setup.mjs --prepare
docker compose --env-file backend/.env -p open-paper-archive -f backend/compose.yml up -d
node --env-file=backend/.env backend/setup.mjs --seed
node --env-file=backend/.env backend/server.mjs
```

Copy the root `.env.example` to an ignored `.env`. The debug Android emulator reaches the gateway at `http://10.0.2.2:18792/`. Restart Metro after setting the URL. Enter `PAPERS_KEY` from the ignored backend env file in Settings. The client build configuration contains the URL. The team key is entered at runtime.

The local fixture binds OpenSearch at 19219 and RustFS at 19019 on the host loopback interface. The fixture disables OpenSearch authentication for local integration. Use authenticated HTTPS endpoints and a private network in a hosted deployment. The API key and storage credentials belong in deployment environment variables or a secrets manager.

### Rebuild the collection

S3 expects `manifest.json` with `schema: 1` and a `records` array referencing JSON objects under `records/`. Each object is a record in the format shown by `fixtures/papers.json`. Apply a private bucket policy. Grant the reindex process read access to the bucket and permission to create and publish search indexes. Grant the API only query and read access to the alias. A live AWS deployment can leave `PAPERS_S3_ENDPOINT` unset and use the AWS credential provider chain.

```sh
node --env-file=backend/.env backend/setup.mjs
```

Use the reported previous index name from OpenSearch when rolling back. Switch the alias with one `_aliases` request. The app queries the active alias for both search and detail.

## Tests and delivery

```sh
npm run lint
npm run typecheck
npm test -- --coverage
npm --prefix backend test
npm run build:bundle
```

Set `PAPERS_LIVE_TEST=1` and run `node --env-file=backend/.env --test backend/archive.test.mjs` after seeding the storage fixture. This exercises English and Turkish analysis, combined filters, real S3 ingestion, alias replacement, and preservation of the last good index after a failed rebuild.

GitHub Actions runs static checks, a 60% search and state line-coverage gate, the real storage suite, the Android build, and an Android smoke test. The `main`, `dev`, and `test` branches map to matching environments for verified previews. Use Conventional Commits, such as `fix: retain the active index on a failed rebuild`.

## Next improvements

Add article collections, an authenticated ingest pipeline for external repositories, and cursor-based search pages for larger collections.

## License

[MIT](LICENSE).
