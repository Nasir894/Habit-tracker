import postgres, { type Sql } from "postgres";
import { ApiError } from "./http";

const store = globalThis as typeof globalThis & { habitDatabase?: Promise<Sql> };

/** Any Postgres database works. Its tables are created on first use. */
export function database(): Promise<Sql> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new ApiError(503, "Groups are not switched on yet. The app needs an online database for them.");
  store.habitDatabase ??= open(url).catch((error) => {
    store.habitDatabase = undefined;
    throw error;
  });
  return store.habitDatabase;
}

async function open(url: string): Promise<Sql> {
  // Neon adds this to its addresses. The driver would pass it on as a server setting, which Postgres refuses.
  const address = new URL(url);
  address.searchParams.delete("channel_binding");
  // Prepared statements do not work through the connection poolers that hosted databases use.
  const sql = postgres(address.href, { prepare: false, max: 5, idle_timeout: 30, onnotice: () => {} });
  try {
    await sql.begin(async (tx) => {
      // Two servers starting at once would otherwise both try to create the tables.
      await tx`select pg_advisory_xact_lock(20270101)`;
      await tx`
        create table if not exists groups (
          id uuid primary key default gen_random_uuid(),
          name text not null,
          code text not null unique,
          created_at timestamptz not null default now()
        )`;
      await tx`
        create table if not exists group_members (
          id uuid primary key default gen_random_uuid(),
          group_id uuid not null references groups on delete cascade,
          name text not null,
          token_hash text not null unique,
          owner boolean not null default false,
          joined_at timestamptz not null default clock_timestamp()
        )`;
      await tx`create unique index if not exists group_members_name on group_members (group_id, lower(name))`;
      await tx`
        create table if not exists group_days (
          member_id uuid not null references group_members on delete cascade,
          day date not null,
          planned smallint not null,
          kept smallint not null,
          focus smallint not null,
          habits smallint,
          primary key (member_id, day)
        )`;
    });
    return sql;
  } catch (error) {
    await sql.end({ timeout: 1 });
    throw error;
  }
}
