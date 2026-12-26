# syntax=docker/dockerfile:1

FROM docker.io/oven/bun:1.5.0-slim AS build
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
RUN bun ci
COPY . .
# CLI の build (vite.cli.config.ts) は含めず、ビューワーだけを build する。
RUN bun run vite build

# 非 root で 8080 を listen する。既定の設定が / で index.html を返すので、設定は足さない。
FROM docker.io/nginx/nginx-unprivileged:1.30.9-alpine3.24
COPY --from=build /app/dist /usr/share/nginx/html
