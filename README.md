# UniLib AI

**[Shared live library](https://campus-lab-groot736.auralbasin4.chatgpt.site/unilib/)** · **[Guest library](https://groot736.github.io/groot736/unilib/)** · [API guide](docs/API.md) · [Schema](apps/api/prisma/schema.prisma)

Search a campus catalog, request a book and follow it from the librarian’s queue to a reader’s loan history. The shared sample uses a [D1 service](https://github.com/groot736/groot736/tree/main/campus) with automatic loan expiry and no personal data entry. The guest library runs on this device with a sample catalog, five-minute holds and fifteen-minute loans.

![UniLib AI interface](assets/demo.png)

## Run the full application

Install Node 22 and Docker Compose. From a fresh clone run

```sh
node scripts/init-local.mjs
docker compose up --build
```

Open [localhost:4000](http://localhost:4000). The initializer writes a private .env file and refuses to overwrite it. Keep the file with your local installation. The container uses a persistent PostgreSQL volume, a single origin for the React build, Express API and authenticated Socket.IO, and a sample catalog. Only the web port binds to localhost.

1. Create a student account with sample details. Open a book and choose Reserve.
2. In a private browser window sign in with the generated ADMIN_EMAIL and ADMIN_PASSWORD from .env. Use Admin to approve the first request.
3. Refresh My Library as the reader. Open the pickup link and issue the book. Renew once, return it and check the history.

## How it works

- The server takes a PostgreSQL row lock per book. Concurrent requests share a single copy count and a reservation queue. An approved request expires in 48 hours. Earlier readers have priority.
- Each loan has a single open ISSUE record. Renewals update its due date and add history. Return closes the issue and restores one copy. Late fees accrue at five units per day after one grace day.
- Search parses metadata, topics and acronyms. Recommendations use circulation history. These features run without an external model key.
- Sample catalog initialization inserts missing titles and leaves existing stock and accounts alone. Student signup does not verify email ownership. Mock OAuth and public staff passwords are disabled.

## Verification

[CI](.github/workflows/circulation.yml) builds the client and API, runs [PostgreSQL checks](apps/api/test/flow.mjs), exercises Chrome and builds the Docker image. The API suite requires a disposable database ending in _test and TEST_DATABASE=disposable. It writes fixtures and should never use a real catalog.

For real campus use, integrate university identity verification, review retention and reading-history consent, use managed migrations and configure HTTPS, rate limits and backups. Start with a fresh database. Older installations may contain inconsistent loans or seeded accounts and should be audited before migration.
