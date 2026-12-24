# ORBIS Companies — Full-Stack Website & Messaging Portal

Zero-dependency Node.js (`>= 18`) web application with a public company overview and a live persistent backend for **inquiries**, **partner applications**, **registered users**, and **in-website Admin messaging** (no demo accounts, no mock data).

## Run locally

```bash
node server.js
```

Open `http://localhost:3000`. The database initializes automatically at `data/orbis_store.json`.

## First-time Admin setup

There are **no hardcoded passwords or demo accounts**. On first boot, either:

1. Open `http://localhost:3000/portal` and create your Admin account via the one-time setup form (automatically disabled once an admin exists), **or**
2. Set environment variables before starting the server:
   - `ADMIN_NAME`
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD` (minimum 10 characters)

## Environment variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `3000` | HTTP port |
| `HOST` | `0.0.0.0` | Bind address |
| `DATA_DIR` | `./data` | Directory holding `orbis_store.json` |
| `SECURE_COOKIES` | `false` (`true` when `NODE_ENV=production` and HTTPS) | Set `true` behind HTTPS/Traefik |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | unset | Optional initial admin creation on empty DB |

On Vercel, data defaults to `/tmp/orbis-data`. Serverless filesystem storage is ephemeral; use persistent external storage for production data that must survive deployments.

## Deploy with Docker (e.g., NEXORA CLOUD)

```bash
docker compose up -d --build
```

Mount `/app/data` to a persistent volume so all users, threads, and messages survive restarts. Terminate HTTPS in your reverse proxy (Traefik, Nginx, or Caddy) and set `SECURE_COOKIES=true`.

## How in-website communication works

- **Visitors without an account** submit an inquiry or partner interest directly on the homepage and immediately receive a private **Conversation Access Code** (also saved as a direct link `/portal?thread=...&key=...`) so they can read replies and message Admin right inside the website.
- **Registered Users & Partners** sign up or sign in at `/portal`, view all their threads, open new ones, and exchange messages with Admin inside the portal.
- **Admin** signs in at `/portal`, views unread counts and filters (**All**, **Inquiries**, **Partners**, **Users**, **Accounts**), updates thread statuses (`open`, `replied`, `closed`), replies in real time, and can initiate a thread with any registered user or partner.
