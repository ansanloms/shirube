# syntax=docker/dockerfile:1

FROM docker.io/node:26.15.1-trixie-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# CLI の build (vite.cli.config.ts) は含めず、ビューワーだけを build する。
RUN npx vite build

# 非 root で 8080 を listen する。既定の設定が / で index.html を返すので、設定は足さない。
FROM docker.io/nginx/nginx-unprivileged:1.31.10-alpine3.24
COPY --from=build /app/dist /usr/share/nginx/html
