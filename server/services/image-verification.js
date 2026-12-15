/**
 * Streetlight image verification.
 *
 * Runs a real vision model (CLIP zero-shot image classification via
 * transformers.js / ONNX Runtime) entirely on the backend. The model scores the
 * uploaded photo against streetlight descriptions and against a fixed set of
 * unrelated-subject descriptions, and the highest-scoring group decides the
 * verdict. No metadata, filename or keyword checks are involved: the decision
 * comes from the pixels.
 */
import fs from 'node:fs'
import path from 'node:path'
import { config, rootDir } from '../config.js'

const POSITIVE_LABELS = [
  'a street light or street lamp beside a road at night',
  'a lamp post or light pole',
  'a broken or damaged street light lamp head with wires',
  'an outdoor street lamp fixture or bulb',
]

const NEGATIVE_LABELS = [
  'a selfie or portrait of a person',
  'an animal or pet',
  'a car, motorcycle or other vehicle',
  'food on a plate',
  'a document, screenshot or page of text',
  'a building or landscape without any street light',
  'a flower or plant',
]

const LABELS = [...POSITIVE_LABELS, ...NEGATIVE_LABELS]

/** Fraction of a positive label's score needed before we accept the image. */
const ACCEPT_THRESHOLD = 0.12

const cacheDir = path.resolve(rootDir, config.visionCacheDir)
fs.mkdirSync(cacheDir, { recursive: true })

let pipelinePromise = null
let loadError = null
let loadStartedAt = 0

async function getClassifier() {
  if (loadError) throw loadError
  if (!pipelinePromise) {
    loadStartedAt = Date.now()
    pipelinePromise = (async () => {
      const { pipeline, env } = await import('@huggingface/transformers')
      env.cacheDir = cacheDir
      env.allowLocalModels = true
      const classifier = await pipeline(
        'zero-shot-image-classification',
        config.visionModel,
        { dtype: 'q8' },
      )
      console.log(
        `[vision] model ${config.visionModel} ready in ${((Date.now() - loadStartedAt) / 1000).toFixed(1)}s`,
      )
      return classifier
    })().catch((error) => {
      loadError = error
      pipelinePromise = null
      console.error('[vision] model could not be loaded:', error?.message || error)
      throw error
    })
  }
  return pipelinePromise
}

/** Loads the model ahead of the first upload so the first citizen is not waiting. */
export function warmUpVisionModel() {
  if (!config.visionEnabled) return
  getClassifier().catch(() => {})
}

const extensionFor = (mime) =>
  ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' })[mime] || 'jpg'

/**
 * Classifies an uploaded image and decides whether it shows streetlight content.
 * @param {{buffer: Buffer, mimetype: string}} file
 */
export async function verifyStreetlightImage(file, { timeoutMs = 30000 } = {}) {
  if (!config.visionEnabled) {
    const error = new Error('Image verification is switched off on this server.')
    error.code = 'verification_disabled'
    throw error
  }

  let timer
  const timedOut = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error('The vision model is still warming up.')
      error.code = 'verification_timeout'
      reject(error)
    }, timeoutMs)
    timer.unref?.()
  })

  try {
    return await Promise.race([runVerification(file), timedOut])
  } finally {
    clearTimeout(timer)
  }
}

async function runVerification(file) {
  const { RawImage } = await import('@huggingface/transformers')
  const classifier = await getClassifier()

  const started = Date.now()
  const image = await RawImage.read(
    new Blob([new Uint8Array(file.buffer)], { type: file.mimetype || 'image/jpeg' }),
  )
  const output = await classifier(image, LABELS, {
    hypothesis_template: 'This is a photo of {}.',
  })

  const scores = new Map(output.map((entry) => [entry.label, entry.score]))
  const positive = POSITIVE_LABELS.map((label) => ({
    label,
    score: scores.get(label) ?? 0,
  })).sort((a, b) => b.score - a.score)
  const negative = NEGATIVE_LABELS.map((label) => ({
    label,
    score: scores.get(label) ?? 0,
  })).sort((a, b) => b.score - a.score)

  const bestPositive = positive[0]
  const bestNegative = negative[0]

  const accepted =
    bestPositive.score >= ACCEPT_THRESHOLD && bestPositive.score > bestNegative.score

  return {
    accepted,
    confidence: Number(bestPositive.score.toFixed(4)),
    matchedLabel: bestPositive.label,
    topUnrelatedLabel: bestNegative.label,
    unrelatedConfidence: Number(bestNegative.score.toFixed(4)),
    scores: [...positive, ...negative]
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((entry) => ({ label: entry.label, score: Number(entry.score.toFixed(4)) })),
    model: config.visionModel,
    durationMs: Date.now() - started,
  }
}

export const VISION_LABELS = LABELS
export { POSITIVE_LABELS, NEGATIVE_LABELS, ACCEPT_THRESHOLD }
