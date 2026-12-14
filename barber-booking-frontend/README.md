# BarberLink frontend

## Backend connection

The frontend uses the Render API at `https://barber-booking-05fs.onrender.com/api` by default. Override it at build time with `VITE_API_BASE_URL` if needed.

Local development uses the exact origin `http://localhost:5173`, which is currently allowed by the backend CORS configuration. Open Vite at `localhost`, not `127.0.0.1`.

## User views and shop profiles

Customers can browse shops and book without an account. Barbers register and sign in from `/login`; their dashboard manages their own shop, appointments, services, hours, and public profile. Admins use the same sign-in form and are routed to the admin dashboard based on their backend role. Admin accounts are provisioned by the backend, not through public registration.

Barbers can upload, replace, or remove a JPEG or PNG shop photo from the Shop profile tab. Images are stored in the backend database and limited to 2 MB. Deploy the backend image-upload changes before using this feature against Render.

## Deploy on Vercel

1. Import this repository into Vercel and set **Root Directory** to `barber-booking-frontend`.
2. Use `npm run build` as the build command and `dist` as the output directory.
3. Set `VITE_API_BASE_URL` to `https://barber-booking-05fs.onrender.com/api` for Production (and Preview if you use preview deployments).
4. Copy the production domain Vercel assigns. In the backend Render service, set `FRONTEND_URL` to `http://localhost:5173,https://<your-vercel-domain>` (replace the placeholder with your exact HTTPS origin, without a trailing slash), then redeploy the backend.

The backend reads `FRONTEND_URL` as a comma-separated allowlist. Keep it restricted to your actual frontend origins; do not use a wildcard.

The included `vercel.json` rewrites client-side routes to the Vite app so direct links such as `/book/1` continue to work after deployment.

## Local development

```sh
npm ci
npm run dev
```

Open the `localhost:5173` URL printed by Vite. To use a local backend instead of Render, set `VITE_API_BASE_URL=/api`; the Vite dev proxy forwards `/api` to `http://localhost:9090`.
