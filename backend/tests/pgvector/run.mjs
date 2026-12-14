// Real PostgreSQL and pgvector, in memory only. No connection string or outbound client.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { vector } from '@electric-sql/pglite-pgvector'

const schema = new URL('../../../supabase/migrations/20261202000000_init_schema.sql', import.meta.url)
const db = new PGlite({ extensions: { vector } })
const input = JSON.parse(readFileSync(0, 'utf8'))

async function setup() {
  // Minimal Supabase catalog objects needed by the migration, not hosted auth/storage.
  await db.exec('create schema extensions; create schema auth; create schema storage;' +
    'create role authenticated; create table auth.users(id uuid primary key);' +
    'create function auth.uid() returns uuid language sql as \'select null::uuid\';' +
    'create table storage.buckets(id text primary key,name text,public boolean);')
  await db.exec(readFileSync(schema, 'utf8'))
  const bucket = await db.query("select public from storage.buckets where id = 'documents'")
  assert.equal(bucket.rows[0].public, false)
  for (const doc of input.documents) {
    await db.query('insert into documents (id,title,category) values ($1,$2,$3)',
      [doc.id, doc.title, doc.category])
  }
}

async function index(rows) {
  await db.transaction(async (tx) => {
    for (const row of rows) {
      await tx.query(
        'insert into chunks(document_id,chunk_index,section,content,embedding) ' +
        'values ($1,$2,$3,$4,$5::extensions.vector) ' +
        'on conflict (document_id,chunk_index) do update set embedding=excluded.embedding, ' +
        'section=excluded.section,content=excluded.content',
        [row.document_id, row.chunk_index, row.section, row.content, JSON.stringify(row.embedding)]
      )
    }
  })
}

async function search(embedding, count, floor) {
  const result = await db.query(
    'select * from public.match_chunks($1::extensions.vector,$2::integer,$3::float8)',
    [JSON.stringify(embedding), count, floor]
  )
  assert.ok(result.rows.length <= count)
  for (const [i, row] of result.rows.entries()) {
    assert.ok(row.similarity >= floor)
    if (i) assert.ok(row.similarity <= result.rows[i - 1].similarity)
    const chunk = input.chunks.find((c) =>
      c.section === row.section && c.document_id === row.document_id)
    assert.equal(chunk.content, row.content)
    assert.equal(input.documents.find((d) => d.id === row.document_id).title, row.title)
    assert.equal(row.source_url, null)
  }
  return result.rows.map((row) => row.section.split(' ')[0])
}

try {
  await setup()
  await index(input.chunks)
  await index(input.chunks.slice(0, 2))
  const total = await db.query('select count(*)::integer as n from chunks')
  assert.equal(total.rows[0].n, input.chunks.length)
  assert.deepEqual(await search(input.queries[0], 1, 1.01), [])
  const ranked = []
  for (const q of input.queries) ranked.push(await search(q, 5, 0.35))
  await db.query('delete from documents where id=$1', [input.documents[0].id])
  const left = await db.query('select id from chunks where document_id=$1', [input.documents[0].id])
  assert.equal(left.rows.length, 0)
  process.stdout.write(JSON.stringify(ranked))
} catch (error) {
  // The underlying database error can contain source text or vectors.
  process.stderr.write('Isolated pgvector check failed (' + (error.code ?? 'database') + ').\n')
  process.exitCode = 1
} finally {
  await db.close()
}
