FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci
COPY backend/src/fixtures/ backend/src/fixtures/
COPY frontend/ frontend/
RUN npm run build && npm prune --omit=dev --workspace backend --include-workspace-root=false

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules node_modules/
COPY --from=build /app/frontend/dist frontend/dist/
COPY backend/ backend/
COPY alexa/index.cjs alexa/
COPY frontend/package.json frontend/
COPY frontend/src/services/voice.js frontend/src/services/
ENV NODE_ENV=production APP_MODE=aws HOST=0.0.0.0
USER node
EXPOSE 5000
CMD ["node", "backend/src/server.js"]
