# GlowFix runs as one Node process: Express serves the API and the built SPA
# from dist/ on the same port.

# ---------- 1. Build the frontend ----------
FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

# ---------- 2. Production dependencies only ----------
FROM node:22-bookworm-slim AS deps
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund \
 && npm cache clean --force

# ---------- 3. Runtime ----------
FROM node:22-bookworm-slim AS runtime

# HOST must not stay 127.0.0.1 inside a container, or the port is unreachable.
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=5050

# libgomp1 is required by onnxruntime-node (the CLIP photo check).
# ca-certificates keeps the HTTPS download of the model weights working.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libgomp1 ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY server ./server
COPY --from=build /app/dist ./dist

# These three paths must survive a redeploy, so mount a volume on each:
#   /app/server/data     JSON store, invite registry, generated owner password
#   /app/server/uploads  citizen photos
#   /app/server/models   CLIP weights (~150 MB, downloaded on first boot)
# With MONGODB_URI set, only uploads and models need a volume. The server derives
# all three from its own location, so no path env vars are needed.
RUN mkdir -p server/data server/uploads server/models \
 && chown -R node:node server/data server/uploads server/models

USER node
EXPOSE 5050

HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||5050)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/index.js"]
