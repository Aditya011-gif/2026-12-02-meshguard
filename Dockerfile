# Stage 1: Build Svelte 5 frontend
FROM node:24-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Build NestJS backend
FROM node:24-alpine AS backend-builder
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci
COPY backend/ ./backend/
COPY api/ ./api/
RUN npm run build:backend

# Stage 3: Production Runtime
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV MESHGUARD_DB_PATH=/app/data/meshguard.db

COPY package*.json ./
RUN npm ci --omit=dev && mkdir -p /app/data

COPY --from=backend-builder /app/dist ./dist
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

EXPOSE 4000
CMD ["node", "dist/backend/src/main.js"]
