// SQLite local para os testes e a prévia. O Worker publicado usa a conexão D1.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
export function database(path = ':memory:') {
  const db = new DatabaseSync(path)
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'))
  return {
    batch(items) {
      db.exec('BEGIN')
      try {
        const r = items.map((x) => x.run())
        db.exec('COMMIT')
        return r
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
    prepare(sql) {
      const q = db.prepare(sql)
      return {
        bind(...args) {
          return {
            all: () => ({ results: q.all(...args) }),
            first: () => q.get(...args),
            run: () => ({ meta: q.run(...args) }),
          }
        },
      }
    },
  }
}
