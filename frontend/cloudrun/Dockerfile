# Image PWA untuk Cloud Run (infra/terraform/gcp). Beda dengan frontend/Dockerfile.frontend
# (docker-compose): ikut membangun frontend/shared (alias @shared, sejak migrasi TSX PR #9)
# dan nginx mem-proxy /v1 ke URL Cloud Run API dari env API_UPSTREAM, port 8080.
#
# Build dari root repo:
#   docker build -f frontend/cloudrun/Dockerfile --build-arg APP=owner \
#     --build-arg VITE_API_KEY=<isi dari Secret Manager> -t <registry>/frontend-owner .
# Catatan: kunci API dibundel ke JS saat build (VITE_API_KEY, sesuai Pdf OQ-GCP-3).
# Untuk produksi perlu login staf (ADR-0007), bukan kunci statis di JS.
FROM node:20-alpine AS build
ARG APP=owner
ARG VITE_API_KEY=""
ARG VITE_F07_NL_SQL=1
ENV VITE_API_KEY=${VITE_API_KEY} \
    VITE_F07_NL_SQL=${VITE_F07_NL_SQL}
WORKDIR /build
COPY frontend/shared/package*.json ./shared/
RUN cd shared && npm ci
COPY frontend/${APP}/package*.json ./${APP}/
RUN cd ${APP} && npm ci
COPY frontend/shared/ ./shared/
COPY frontend/${APP}/ ./${APP}/
RUN cd ${APP} && npm run build

FROM nginx:1.27-alpine
ARG APP=owner
# Template di /etc/nginx/templates di-envsubst saat start (hanya variabel yang ada, mis. API_UPSTREAM).
COPY frontend/cloudrun/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /build/${APP}/dist /usr/share/nginx/html
EXPOSE 8080
