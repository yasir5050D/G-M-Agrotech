# G&M Agrotech Solutions — Standalone Node.js + Prisma + PostgreSQL Backend

A completely decoupled Node.js + Express + TypeScript + Prisma ORM backend configured for **PostgreSQL**, handling authentication, role-based access control, dual-option INR tariff rates, bookings, fleet drivers, spray execution logs, grower inquiries, notifications, weather telemetry, and agronomist guidance.

## Directory Structure

```
server/
├── Dockerfile
├── package.json
├── tsconfig.json
├── .env.example
├── prisma/
│   ├── schema.prisma      # PostgreSQL schema (Users, Drivers, RateCard, Bookings, Logs, Inquiries, Feedbacks)
│   └── seed.ts            # Idempotent seed script (Self Spray ₹1.75/L · Our Person ₹3.00/L)
└── src/
    ├── index.ts           # Standalone HTTP server + graceful Prisma shutdown
    ├── app.ts             # Express app with origin allowlist CORS & security headers
    ├── api.router.ts      # Master /api router + PostgreSQL health check
    ├── lib/
    │   └── prisma.ts      # Singleton PrismaClient
    ├── middleware/
    │   └── auth.ts        # scrypt password hashing, HMAC Bearer tokens & RBAC
    └── routes/
        ├── auth.routes.ts
        ├── bookings.routes.ts
        ├── drivers.routes.ts
        ├── rates.routes.ts
        ├── notifications.routes.ts
        ├── inquiries.routes.ts
        ├── weather.routes.ts
        └── advisor.routes.ts
```

## Quick Start

1. **Install dependencies:**
   ```bash
   cd server
   npm install
   ```

2. **Configure environment:**
   ```bash
   cp .env.example .env
   ```
   Set `DATABASE_URL` to your PostgreSQL connection string (e.g. `postgresql://postgres:password@localhost:5432/gm_agrotech?schema=public`) and configure `CORS_ORIGIN`.

3. **Push / migrate schema and seed initial data:**
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   npm run prisma:seed
   ```

4. **Start the server:**
   ```bash
   npm run dev        # Development with tsx watch (default http://localhost:5000)
   # or
   npm run build && npm start
   ```

5. **Connect the frontend:**
   Set `BACKEND_API_URL=http://localhost:5000` (or your deployed backend URL) in your frontend environment, or configure the API base URL in `ApiService`.
