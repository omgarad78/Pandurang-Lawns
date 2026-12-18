# Production Deployment

This folder packages Pandurang Lawns as three containers:

- `db` — PostgreSQL 16 (`pandurang_pgdata` volume)
- `backend` — FastAPI + Alembic migrations + Pillow image pipeline (`pandurang_storage` volume)
- `web` — Nginx serving the built React application and proxying `/api`, `/sitemap.xml`, and `/robots.txt`

## 1. Configure environment

```sh
cp deploy/.env.production.example deploy/.env
```

Set a long `SECRET_KEY` (32+ random characters), a strong `POSTGRES_PASSWORD`, and your real `PUBLIC_BASE_URL` and `FRONTEND_ORIGINS`.

## 2. Build and start

From the repository root or `deploy/`:

```sh
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
```

## 3. Seed starter content and create the initial admin user

```sh
docker compose -f deploy/docker-compose.yml --env-file deploy/.env exec backend python -m app.seed
```

Inspect the generated initial password inside the container (or sign in at `/admin/login` and change the password immediately):

```sh
docker compose -f deploy/docker-compose.yml --env-file deploy/.env exec backend cat /app/.admin_initial_password
```

Delete `/app/.admin_initial_password` after recording or changing the password:

```sh
docker compose -f deploy/docker-compose.yml --env-file deploy/.env exec backend rm -f /app/.admin_initial_password
```

## 4. HTTPS

Put a TLS-terminating reverse proxy (Caddy, Nginx with Certbot, or a cloud load balancer) in front of `WEB_PORT` so `COOKIE_SECURE=true` cookies are delivered over HTTPS.
