# Chatflow

Chatflow is an IRC-style team chat application with a Quasar frontend and an AdonisJS backend. The demo workspace is called Northwind.

## Stack and libraries

- Vue and TypeScript
- AdonisJS, Lucid ORM, VineJS validation, access-token auth, and WebSockets (`ws`) for live events (`backend`)
- PostgreSQL
- Quasar for UI components, dialogs, and notifications
- Pinia for state management
- Vue Router for navigation
- Vite through the Quasar CLI for development and builds
- SCSS for styling and Material Icons from `@quasar/extras`
- ESLint, Prettier, and vue-tsc for code checks

## Run locally
Requirements: Node.js and a running PostgreSQL server.

### 1. Backend (terminal 1)

```bash
cd backend
npm ci
```

Copy the example configuration to `backend/.env`, then fill in your own `DB_USER` and `DB_PASSWORD`:

```bash
cp .env.example .env
```

`APP_KEY` is the secret AdonisJS uses to encrypt cookies; the backend does not start without it. Generate a random key and paste it after `APP_KEY=`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Create the database, run the migrations, fill it with demo data, and start the server:

```bash
psql -U postgres -c "CREATE DATABASE chatflow;"
node ace codegen 
node ace migration:run
node ace db:seed
npm run dev
```

The API runs at `http://localhost:3333`.

### 2. Frontend (terminal 2)

```bash
cd frontend
npm ci
npm run dev
```

The app opens at `http://localhost:9200`.

Seeded login: `johndoe` / `chatflow123`.