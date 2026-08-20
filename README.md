# PetrojetTask — Multi-Warehouse Inventory & Stock Transfer System

A Next.js (App Router) + PostgreSQL application for tracking stock across multiple
warehouses and moving it between them through an **atomic** database transaction.

## Stack

| Concern    | Choice                                                  |
| ---------- | ------------------------------------------------------- |
| Framework  | Next.js 16 (App Router), React 19, TypeScript            |
| Database   | PostgreSQL 17                                            |
| ORM        | Prisma 7 (with the `@prisma/adapter-pg` driver adapter)   |
| Validation | Zod 4                                                    |
| Styling    | Tailwind CSS 4                                           |
| Mutations  | Server Actions                                           |

---

## Getting started

### 1. Prerequisites

- Node.js 20+ (developed on 24)
- A running PostgreSQL 17 instance on `localhost:5432`

### 2. Install dependencies

```bash
npm install
```

A `postinstall` hook runs `prisma generate`, so the typed client is built
automatically on a fresh clone.

### 3. Create the database

```bash
psql -U postgres -c "CREATE DATABASE petrojet_task;"
```

> On Windows, `psql` lives in `C:\Program Files\PostgreSQL\17\bin` — add it to
> your PATH or call it with the full path.

### 4. Configure the connection

Copy the example env file and fill in your Postgres password:

```bash
cp .env.example .env
```

```
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/petrojet_task?schema=public"
```

### 5. Run the migration

```bash
npx prisma migrate dev
```

This creates all five tables, the foreign keys, the unique constraints and the
`CHECK` constraints described below.

### 6. Seed sample data

```bash
npx prisma db seed
```

Seeds 3 warehouses, 8 products and 19 inventory rows — several of them
deliberately at or under their reorder level so the low-stock indicator has
something to show immediately.

### 7. Run the app

```bash
npm run dev
```

Open <http://localhost:3000>. The root path redirects to `/inventory`.

---

## Database schema

Five tables, all named in `snake_case` at the database level (Prisma models are
`camelCase` and mapped with `@map`).

```
products ──────┬──< warehouse_inventory >──── warehouses
               │                                 │ │
               │                                 │ │ source / target
               └──< transfer_items >── stock_transfers
```

### `products`

`id`, `sku` (unique), `name`, `unit_price` `DECIMAL(12,2)`, `created_at`.

`DECIMAL` rather than a float — money should never be stored in binary floating
point.

### `warehouses`

`id`, `code` (unique, e.g. `WH-CAIRO-01`), `name`, `location`.

### `warehouse_inventory`

`id`, `warehouse_id` (FK), `product_id` (FK), `quantity`, `reorder_level`.

- **`UNIQUE (warehouse_id, product_id)`** — one stock row per product per
  warehouse. This is also what makes the `upsert` in the transfer transaction
  safe: two concurrent transfers into the same empty slot cannot both insert.
- **`CHECK (quantity >= 0)`** — the database itself refuses negative stock, so
  even a bug in application code cannot corrupt the balance.
- **`CHECK (reorder_level >= 0)`**.

### `stock_transfers`

`id`, `source_warehouse_id` (FK), `target_warehouse_id` (FK), `status`
(`DRAFT` / `COMPLETED` / `CANCELLED` — a real Postgres enum), `created_at`,
`completed_at`.

- **`CHECK (source_warehouse_id <> target_warehouse_id)`** — the "different
  warehouses" rule is enforced in three places: in the browser, in the Zod
  schema on the server, and finally here in the database.

### `transfer_items`

`id`, `transfer_id` (FK, `ON DELETE CASCADE`), `product_id` (FK), `quantity`.

- **`CHECK (quantity > 0)`**.
- **`UNIQUE (transfer_id, product_id)`** — stops the same SKU appearing twice on
  one transfer, which would otherwise silently double the deduction.

### A note on `CHECK` constraints

Prisma's schema language has no syntax for `CHECK` constraints, so they were
added as raw SQL in the migration (`prisma/migrations/*/migration.sql`) after
generating it with `prisma migrate dev --create-only`. They are part of the
committed migration and are applied on every fresh setup.

---

## Feature A — Inventory overview

`/inventory` — [src/app/inventory/page.tsx](src/app/inventory/page.tsx)

- Every product with its stock **aggregated across all warehouses**.
- A **low-stock badge** on any product where `quantity <= reorder_level` in *any
  single warehouse* — hovering the badge names the warehouses that triggered it.
- A **warehouse filter** (`?warehouse=<id>`) that narrows the totals to one
  location. When filtered, products that location does not stock drop out.
- An expandable per-warehouse breakdown under each product name.

The query lives in [src/server/inventory.ts](src/server/inventory.ts). It pulls
each product with its per-warehouse rows in a single query and sums in
TypeScript: because the low-stock rule is per warehouse, those rows are needed
regardless, so a separate SQL `SUM` would only add a round trip for a number
already in hand.

## Feature B — Multi-item stock transfer

`/transfers/new` — [src/app/transfers/new/page.tsx](src/app/transfers/new/page.tsx)

A dynamic form: pick source and target warehouses, then add or remove as many
product/quantity lines as needed. Each line shows live availability in the
selected source warehouse, and the submit button is blocked client-side when
source equals target or a product is repeated.

### The transaction

[src/server/transfers.ts](src/server/transfers.ts) — the core of the assignment.
Everything below runs inside one `prisma.$transaction`, so any failure rolls the
whole thing back:

1. **Both warehouses still exist.**
2. **Pre-flight validation of every line.** All source stock rows are read at
   once and *every* shortfall is collected before anything is written — the user
   sees the complete list of problems rather than fixing them one at a time. If
   the list is non-empty the transaction aborts and no stock moves.
3. **The transfer is inserted as `DRAFT`** together with its line items.
4. **Stock is moved, line by line:**
   - The deduction is a _conditional_ update —
     `WHERE warehouse_id = ? AND product_id = ? AND quantity >= ?`. If a
     concurrent transfer drained the stock between step 2 and this write, zero
     rows match, the code throws, and the whole transaction rolls back rather
     than driving the balance negative. This closes the check-then-act race a
     plain read-then-write would leave open.
   - The credit to the target is an `upsert`: it **creates the inventory row
     automatically** when the target warehouse has never stocked that product,
     otherwise it increments the existing one.
5. **Only then is the status flipped to `COMPLETED`** with a `completed_at`
   timestamp.

If any step throws, Postgres rolls back: no partial deduction, no orphaned
`DRAFT`, no stock invented or lost.

> **Why the conditional update instead of `SELECT … FOR UPDATE`?** Both are
> correct. The guarded `UPDATE` gives the same safety in one statement without
> holding explicit row locks, and it degrades gracefully — a lost race produces a
> clean "please try again" rather than a lock-wait timeout. The
> `CHECK (quantity >= 0)` constraint is the final backstop underneath both.

`/transfers` lists recent transfers with their status and line items.

---

## Validation layers

| Layer    | What it catches                                                    |
| -------- | ------------------------------------------------------------------ |
| Browser  | Required fields, `min=1` quantities, same-warehouse, duplicate SKUs |
| Zod      | Types, positive integers, ≥1 line item, same-warehouse, duplicates  |
| Business | Sufficient stock in the source warehouse for every line             |
| Database | FKs, unique constraints, `CHECK` constraints                        |

Client-side checks are convenience only — every rule is re-enforced on the
server, since a Server Action is a public HTTP endpoint.

---

## Project structure

```
prisma/
  schema.prisma          Models, relations, indexes
  migrations/            SQL migrations (incl. hand-added CHECK constraints)
  seed.ts                Sample warehouses, products and stock
src/
  app/
    inventory/page.tsx   Feature A - overview, filter, low-stock
    transfers/page.tsx   Transfer history
    transfers/new/       Feature B - the form
  components/
    warehouse-filter.tsx Client component driving ?warehouse=
    transfer-form.tsx    Dynamic multi-item form (useActionState)
  server/
    inventory.ts         Read queries (server-only)
    transfers.ts         "use server" - the transfer transaction
  lib/
    prisma.ts            PrismaClient singleton + pg driver adapter
    validation.ts        Zod schemas shared by the action
```

## Useful commands

| Script               | Does                                              |
| -------------------- | ------------------------------------------------- |
| `npm run dev`        | Dev server on http://localhost:3000                |
| `npm run build`      | Production build                                   |
| `npm run lint`       | ESLint                                             |
| `npm run db:migrate` | Apply migrations (`prisma migrate dev`)            |
| `npm run db:seed`    | Load the sample data                               |
| `npm run db:reset`   | Drop, re-migrate and re-seed — back to a known state |
| `npm run db:studio`  | Browse the data in Prisma Studio                   |

## Verified behaviour

Checked against the live database during development:

- Transferring 10 × `PJ-VLV-1001` and 50 × `PJ-PIP-2001` from `WH-CAIRO-01` to
  `WH-SUEZ-03` moved Cairo 120 → 110 and 340 → 290, took Suez 25 → 75, and
  **created** the missing `PJ-VLV-1001` row in Suez at 10. The transfer was
  recorded `COMPLETED` with both line items.
- A transfer whose second line requested 999 of a product with 6 in stock was
  rejected with a per-line breakdown. The *valid* first line was **not**
  applied, and no `DRAFT` row was left behind — the whole transaction rolled
  back.
- `UPDATE warehouse_inventory SET quantity = -1` and an insert with
  `source_warehouse_id = target_warehouse_id` are both rejected by Postgres
  itself, independently of the application.
