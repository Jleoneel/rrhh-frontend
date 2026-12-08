# Imagen del frontend SITH: compila con Vite y sirve el dist con nginx,
# que además hace de proxy de /api y /uploads hacia el backend.
# Construir:  podman build -t hpvcb-frontend .
#
# VITE_API_URL vacío (.env.production) → el frontend llama a /api y
# /uploads en su mismo origen, así funciona con cualquier IP o dominio.

# ---- Etapa 1: build ----
FROM docker.io/library/node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Etapa 2: nginx ----
# nginx-unprivileged corre sin root y escucha en 8080 (no en 80).
FROM docker.io/nginxinc/nginx-unprivileged:1.28-alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
