set shell := ["bash", "-euo", "pipefail", "-c"]

host := "localhost"
port := "5173"

# `serve` listens on all interfaces so other devices on the LAN can reach it
serve_host := "0.0.0.0"
serve_port := "5566"

default:
    @just --list

# Install pinned dependencies (Node >= 22.18)
install:
    npm ci

# Vite dev server with HMR
dev: _deps
    npm run dev -- --host {{host}} --port {{port}} --strictPort

# Production build into dist/
build: _deps
    npm run build
    node scripts/compress-dist.mjs dist

# Build, then serve dist/ (brotli, Range) over the LAN on port 5566
serve: build
    node scripts/serve.mjs --host {{serve_host}} --port {{serve_port}} --dir dist

# Prettier --write on opted-in files only (see .prettierignore; mirrored files are excluded)
format: _deps
    npm run format
    git diff --check

# Check formatting without writing
format-check: _deps
    npm run format:check

# ESLint (incl. local rules in eslint-rules/) + strict typecheck
lint: _deps
    npm run lint
    npm run typecheck

# Apply ESLint autofixes
lint-fix: _deps
    npm run lint:fix

# Node test runner over tests/*.test.mjs
test: _deps
    npm test

# Same as CI: typecheck + tests + build
check: lint format-check test build

# Re-render public/*.webp posters; needs `just dev` running and Chrome
poster *args: _deps
    npm run poster -- {{args}}

_deps:
    @test -d node_modules || npm ci

# Load-performance probe (6x CPU throttle, software GL). Needs `just serve` running. See PERF-LOG.md
perf *args: _deps
    node scripts/perf.mjs {{args}}
