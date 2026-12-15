/**
 * Local JSON store.
 *
 * Used when MONGODB_URI is not configured (or MongoDB is unreachable) so the
 * application runs out of the box. It exposes the same tiny collection API as
 * the MongoDB adapter in ./mongo.js.
 */
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'

const clone = (value) => (value === undefined ? value : structuredClone(value))

const matches = (doc, query) =>
  Object.entries(query || {}).every(([key, value]) => doc[key] === value)

export async function createFileStore(file) {
  await fsp.mkdir(path.dirname(file), { recursive: true })

  const TABLES = ['users', 'complaints', 'poles', 'wards', 'crews', 'audit', 'passwordResets']

  let data = {}
  if (fs.existsSync(file)) {
    try {
      data = JSON.parse(await fsp.readFile(file, 'utf8'))
    } catch (error) {
      console.warn(`[db] Could not read ${file} (${error.message}); starting with an empty store.`)
    }
  }
  for (const table of TABLES) data[table] ??= []

  let writeChain = Promise.resolve()
  const persist = () => {
    const snapshot = JSON.stringify(data, null, 2)
    writeChain = writeChain
      .then(async () => {
        const tmp = `${file}.tmp`
        await fsp.writeFile(tmp, snapshot, 'utf8')
        await fsp.rename(tmp, file)
      })
      .catch((error) => console.error('[db] Failed to persist the local store:', error.message))
    return writeChain
  }

  const collection = (name) => {
    const rows = data[name]
    return {
      async insert(doc) {
        rows.push(clone(doc))
        await persist()
        return clone(doc)
      },
      async findById(id) {
        const found = rows.find((row) => row.id === id)
        return found ? clone(found) : null
      },
      async findOne(query = {}) {
        const found = rows.find((row) => matches(row, query))
        return found ? clone(found) : null
      },
      async find(query = {}) {
        return rows.filter((row) => matches(row, query)).map(clone)
      },
      async updateById(id, patch) {
        const index = rows.findIndex((row) => row.id === id)
        if (index < 0) return null
        rows[index] = { ...rows[index], ...clone(patch) }
        await persist()
        return clone(rows[index])
      },
      async deleteById(id) {
        const index = rows.findIndex((row) => row.id === id)
        if (index < 0) return false
        rows.splice(index, 1)
        await persist()
        return true
      },
      async count(query = {}) {
        return rows.filter((row) => matches(row, query)).length
      },
      async clear() {
        rows.length = 0
        await persist()
      },
    }
  }

  return {
    kind: 'file',
    ...Object.fromEntries(TABLES.map((table) => [table, collection(table)])),
    async close() {},
  }
}
