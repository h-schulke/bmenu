import { Hono } from 'hono'
import { cors } from 'hono/cors'

type Env = {
  DB: D1Database
}

const app = new Hono<{ Bindings: Env }>()

app.use('*', cors())

// ---------- DB 헬퍼 ----------
async function dbAll(db: D1Database, sql: string, params: any[] = []) {
  const stmt = db.prepare(sql)
  for (let i = 0; i
