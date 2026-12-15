import fs from 'node:fs'
import path from 'node:path'
import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { config, rootDir } from './config.js'
import authRoutes from './routes/auth.js'
import profileRoutes from './routes/profile.js'
import complaintRoutes from './routes/complaints.js'
import adminRoutes from './routes/admin.js'
import technicianRoutes from './routes/technician.js'
import ownerRoutes from './routes/owner.js'
import publicRoutes from './routes/public.js'
import { errorHandler, notFoundHandler } from './middleware/error.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')

  // Render terminates TLS in front of Express (one proxy hop), so rate limits
  // and request logs see the real client address instead of the proxy's.
  const trustedHops = Number(process.env.TRUST_PROXY_HOPS)
  if (Number.isFinite(trustedHops) && trustedHops > 0) {
    app.set('trust proxy', trustedHops)
  }

  const allowedOrigins = [
    ...new Set([
      ...config.clientOrigins,
      'https://glowfix.com',
      'https://www.glowfix.com',
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ]),
  ]

  app.use(cors({ origin: allowedOrigins }))
  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: true }))

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'glowfix-api', time: new Date().toISOString() })
  })

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many attempts. Please try again in a few minutes.' },
  })

  app.use('/uploads', express.static(config.uploadDir, { maxAge: '7d', fallthrough: true }))

  app.use('/api/auth', authLimiter, authRoutes)
  app.use('/api/profile', profileRoutes)
  app.use('/api/complaints', complaintRoutes)
  app.use('/api/admin', adminRoutes)
  app.use('/api/technician', technicianRoutes)
  app.use('/api/owner', ownerRoutes)
  app.use('/api/public', publicRoutes)

  app.use('/api', notFoundHandler)

  const distDir = path.join(rootDir, 'dist')
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir))
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next()
      /* dotfiles: 'allow' so projects living under a dotted folder still deep-link */
      return res.sendFile(path.join(distDir, 'index.html'), { dotfiles: 'allow' })
    })
  }

  app.use(errorHandler)

  return app
}
