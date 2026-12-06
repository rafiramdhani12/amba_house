import "dotenv/config"
import {drizzle} from "drizzle-orm/node-postgres"
import {Pool} from "pg"

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
    throw new Error("DATABASE_URL is not defined")
}

// karena next js me re render setiap hot reload ini untuk mencegah re connection server
const globalForPg = globalThis as unknown as {
    pool: Pool | undefined
}

const pool = globalForPg.pool ?? new Pool({connectionString})

if (process.env.NODE_ENV !== "production") {
  globalForPg.pool = pool;
}

export const db = drizzle({client : pool})