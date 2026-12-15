import { config } from '../config.js'
import { createFileStore } from './fileStore.js'

let store = null

export async function initStore() {
  if (config.mongoUri) {
    try {
      const { connectMongo } = await import('./mongo.js')
      store = await connectMongo(config.mongoUri)
      console.log('[db] Connected to MongoDB.')
      return store
    } catch (error) {
      console.warn(`[db] MongoDB is not reachable (${error.message}). Falling back to the local JSON store.`)
    }
  } else {
    console.log('[db] MONGODB_URI not set — using the local JSON store.')
  }

  store = await createFileStore(config.dataFile)
  console.log(`[db] Local store ready at ${config.dataFile}`)
  return store
}

export function getStore() {
  if (!store) throw new Error('The data store has not been initialised yet.')
  return store
}

export function setStore(next) {
  store = next
}
