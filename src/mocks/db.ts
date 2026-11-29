/**
 * Shared in-memory store — docs/04-MOCK-DATA-STRATEGY.md §3.1.
 *
 * Each module's `mocks/fixtures.ts` seeds its own tables here at import time
 * (see `src/mocks/index.ts`); each module's `mocks/gateway.ts` reads/writes
 * through this same store. Writes during a session never mutate the fixture
 * source — a full page reload re-imports fixtures and resets to a clean seed.
 */

type Row = { id: string };

class Table<T extends Row> {
  private rows = new Map<string, T>();

  seed(initial: T[]) {
    for (const row of initial) this.rows.set(row.id, structuredClone(row));
  }

  list(): T[] {
    return Array.from(this.rows.values());
  }

  get(id: string): T | undefined {
    return this.rows.get(id);
  }

  insert(row: T): T {
    this.rows.set(row.id, row);
    return row;
  }

  update(id: string, patch: Partial<T>): T {
    const existing = this.rows.get(id);
    if (!existing) throw new Error(`Not found: ${id}`);
    const updated = { ...existing, ...patch };
    this.rows.set(id, updated);
    return updated;
  }

  remove(id: string): void {
    this.rows.delete(id);
  }
}

class InMemoryDb {
  private tables = new Map<string, Table<Row>>();

  table<T extends Row>(name: string): Table<T> {
    if (!this.tables.has(name)) this.tables.set(name, new Table<Row>());
    return this.tables.get(name) as unknown as Table<T>;
  }
}

export const db = new InMemoryDb();
