# UniLib AI

**[Open the interactive demo ↗](https://groot736.github.io/groot736/unilib/)**

Browse the sample catalog and manage a guest shelf on this device.

A university library app for finding titles, requesting reservations and managing loans. The web client and API share an npm workspace, with PostgreSQL storing books, users and circulation records.

[Frontend preview](https://web-six-chi-77.vercel.app/) · [Architecture](docs/ARCHITECTURE.md) · [API guide](docs/API.md) · [Database schema](apps/api/prisma/schema.prisma)

![UniLib AI library interface](assets/demo.png)

## What to try

- **Find a book.** Search for `available computer science books above 4`. The [search service](apps/api/src/services/ai.service.ts) extracts filters, builds Prisma queries and ranks matches using metadata, title tokens and acronyms.
- **Reserve a title.** A signed-in reader can submit a request and view their own reservations. Faculty and administrators can review the wider queue through [role-gated routes](apps/api/src/routes/reservations.ts).
- **Follow a loan.** Inspect the [transaction routes](apps/api/src/routes/transactions.ts), [fine calculation](apps/api/src/services/fine.service.ts) and [analytics](apps/api/src/routes/analytics.ts) to see how circulation data reaches the dashboard.

The search and recommendation features use application logic and catalog data. The frontend includes [sample data](apps/web/src/lib/mock.ts) for previewing the interface. Run the API and database locally to test persistent changes.

## Run locally

Use Node.js, npm, Docker Compose and a Bash-compatible shell. Run commands from the repository root.

```sh
git clone https://github.com/groot736/smart-library-manager.git
cd smart-library-manager
npm ci
cp -n apps/api/.env.example apps/api/.env
docker compose up -d postgres
```

Set `DATABASE_URL` to match the development database in [docker-compose.yml](docker-compose.yml). Set your own `JWT_SECRET` and `JWT_REFRESH_SECRET` in `apps/api/.env`. Keep credentials local. Once PostgreSQL is ready, initialize a fresh development database.

```sh
npm run prisma:generate -w apps/api
npm run prisma:migrate -w apps/api
npm run prisma:seed -w apps/api
npm run dev
```

Open [the web client](http://localhost:5173). [The API client](apps/web/src/lib/api.ts) defaults to `http://localhost:4000/api`. Set `VITE_API_URL` when pointing the client at another backend.

## Project map

| Directory | Responsibility |
| --- | --- |
| [apps/web](apps/web) | React, TypeScript, Vite, Zustand and dashboard views |
| [apps/api](apps/api) | Express routes, Zod validation, Prisma and application services |
| [apps/api/prisma](apps/api/prisma) | Relational schema and migrations |
| [scripts](scripts) | Local setup and Docker utilities |

Run `npm run build` to compile both applications and `npm run lint` for the web client. The root test script is a placeholder.

[Subhadeep Mondal](https://github.com/groot736)
