# ==============================================================================
# Stage 1 : Build du frontend Vue 3 + Vite (si présent)
# ==============================================================================
FROM node:22-alpine AS frontend-builder

WORKDIR /build
COPY . .

RUN mkdir -p /frontend-dist && \
    if [ -f frontend/package.json ]; then \
      cd frontend && \
      npm install && \
      npm run build && \
      cp -r dist/. /frontend-dist/; \
    fi

# ==============================================================================
# Stage 2 : Runtime Backend Node.js + SQLite (better-sqlite3) + Frontend statique
# ==============================================================================
FROM node:22-alpine AS runtime

WORKDIR /app

# Outils de compilation nécessaires si better-sqlite3 doit compiler un binaire natif
RUN apk add --no-cache python3 make g++

COPY backend/package*.json ./
RUN npm install --omit=dev && \
    apk del python3 make g++

COPY backend/src ./src
COPY --from=frontend-builder /frontend-dist ./public

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/data

RUN mkdir -p /data/favicons /data/media/icons /data/media/screenshots

EXPOSE 3000

CMD ["node", "src/index.js"]