# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS frontend
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./frontend/
COPY frontend/api-sdk ./frontend/api-sdk
RUN npm --prefix frontend ci
COPY frontend ./frontend
RUN npm --prefix frontend run build:sdk && npm --prefix frontend run build

FROM golang:1.26.12-alpine AS backend
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd ./cmd
COPY internal ./internal
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

FROM alpine:3.22
RUN addgroup -S app && adduser -S -G app -H app && apk add --no-cache ca-certificates
WORKDIR /app
LABEL org.opencontainers.image.source="https://github.com/mmaslova/ai-for-developers-project-387"
LABEL org.opencontainers.image.title="Call Booking Calendar"
COPY --from=backend /out/server /app/server
COPY --from=frontend /src/frontend/dist /app/static
ENV PORT=8080
ENV STATIC_DIR=/app/static
USER app
EXPOSE 8080
CMD ["/app/server"]
