-- NEO Chat-Bot Assistant: initial schema
-- Tables: admins, documents, chunks (pgvector), feedback + storage bucket + match_chunks()
-- Visitors have no account. The FastAPI backend uses the service-role key (bypasses RLS).

create extension if not exists vector with schema extensions;

-- Admins: EB / Tech members who manage the knowledge base, linked to Supabase Auth
create table public.admins (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);

-- Documents in the club knowledge base
create type public.document_category as enum (
  'about', 'history', 'eb', 'departments', 'projects', 'events', 'joining'
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category public.document_category not null,
  source_path text,          -- object path in the "documents" Storage bucket
  source_url text,           -- public page a visitor can open from a citation
  created_by uuid references public.admins (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Chunks: passages of a document with their embedding, used for retrieval.
-- 1536 dims = openai/text-embedding-3-small. Change it if you pick another embedding model.
create table public.chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents (id) on delete cascade,
  chunk_index int not null,
  section text,
  content text not null,
  embedding extensions.vector(1536) not null,
  created_at timestamptz not null default now(),
  unique (document_id, chunk_index)
);

create index chunks_embedding_idx on public.chunks
  using hnsw (embedding extensions.vector_cosine_ops);

-- Feedback: anonymous (no name, email or IP stored)
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  helpful boolean,
  flagged boolean not null default false,
  comment text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index feedback_flagged_idx on public.feedback (flagged) where flagged and not resolved;

-- Keep documents.updated_at fresh
create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger documents_set_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- Similarity search used by the backend RAG step
create function public.match_chunks(
  query_embedding extensions.vector(1536),
  match_count int default 5,
  min_similarity float default 0.0
)
returns table (
  chunk_id uuid,
  document_id uuid,
  title text,
  section text,
  source_url text,
  content text,
  similarity float
)
language sql stable
set search_path = public, extensions
as $$
  select
    c.id, d.id, d.title, c.section, d.source_url, c.content,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.chunks c
  join public.documents d on d.id = c.document_id
  where 1 - (c.embedding <=> query_embedding) >= min_similarity
  order by c.embedding <=> query_embedding
  limit match_count;
$$;

-- Row Level Security: on everywhere. No public policies, so the anon key can read nothing.
-- The backend uses the service-role key; admin-facing policies can be added later.
alter table public.admins enable row level security;
alter table public.documents enable row level security;
alter table public.chunks enable row level security;
alter table public.feedback enable row level security;

create function public.is_admin() returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where id = auth.uid());
$$;

create policy "admins read own row" on public.admins
  for select to authenticated using (id = auth.uid());

-- Private bucket for original uploaded files
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;
