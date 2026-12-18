-- Execute this migration in Supabase SQL Editor before configuring the app.
create extension if not exists unaccent;

create table public.ministerios (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique check (char_length(trim(nome)) > 0),
  ordem integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  papel text not null check (papel in ('geral', 'ministerio')),
  ministerio_id uuid references public.ministerios(id) on delete restrict,
  created_at timestamptz not null default now(),
  check ((papel = 'geral' and ministerio_id is null) or (papel = 'ministerio' and ministerio_id is not null))
);

create table public.musicas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(trim(titulo)) > 0),
  artista text not null check (char_length(trim(artista)) > 0),
  ministerio_id uuid not null references public.ministerios(id) on delete restrict,
  tom_original text not null check (tom_original in ('C','C#','Cm','C#m','D','D#','Dm','D#m','E','Em','F','F#','Fm','F#m','G','G#','Gm','G#m','A','A#','Am','A#m','B','Bm')),
  tom_modificado text check (tom_modificado is null or tom_modificado in ('C','C#','Cm','C#m','D','D#','Dm','D#m','E','Em','F','F#','Fm','F#m','G','G#','Gm','G#m','A','A#','Am','A#m','B','Bm')),
  video_url text check (video_url is null or video_url ~* '^https?://(www\.)?(youtube\.com|m\.youtube\.com|youtu\.be)/'),
  letra text not null check (char_length(trim(letra)) > 0),
  informacoes_adicionais text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (tom_modificado is null or tom_modificado <> tom_original)
);

-- `unaccent` is marked STABLE by PostgreSQL; this wrapper makes it usable in an index.
create or replace function public.unaccent_immutable(valor text) returns text language sql immutable parallel safe as $$
  select public.unaccent('public.unaccent', valor)
$$;
create unique index musicas_titulo_ministerio_unico on public.musicas (lower(public.unaccent_immutable(titulo)), ministerio_id);
create index musicas_busca_titulo on public.musicas (lower(public.unaccent_immutable(titulo)));

create or replace function public.atualizar_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
create trigger musicas_updated_at before update on public.musicas for each row execute function public.atualizar_updated_at();

-- SECURITY DEFINER avoids recursive RLS evaluation when policies test the caller's profile.
create or replace function public.meu_papel() returns text language sql stable security definer set search_path = public as $$
  select papel from public.perfis where id = auth.uid()
$$;
create or replace function public.meu_ministerio() returns uuid language sql stable security definer set search_path = public as $$
  select ministerio_id from public.perfis where id = auth.uid()
$$;

alter table public.ministerios enable row level security;
alter table public.perfis enable row level security;
alter table public.musicas enable row level security;

create policy "leitura pública de ministérios" on public.ministerios for select using (true);
create policy "geral gerencia ministérios" on public.ministerios for all using (public.meu_papel() = 'geral') with check (public.meu_papel() = 'geral');
create policy "usuário lê próprio perfil" on public.perfis for select using (id = auth.uid());
create policy "leitura pública de músicas" on public.musicas for select using (true);
create policy "geral gerencia todas músicas" on public.musicas for all using (public.meu_papel() = 'geral') with check (public.meu_papel() = 'geral');
create policy "ministério insere próprias músicas" on public.musicas for insert with check (public.meu_papel() = 'ministerio' and ministerio_id = public.meu_ministerio());
create policy "ministério edita próprias músicas" on public.musicas for update using (public.meu_papel() = 'ministerio' and ministerio_id = public.meu_ministerio()) with check (public.meu_papel() = 'ministerio' and ministerio_id = public.meu_ministerio());
create policy "ministério apaga próprias músicas" on public.musicas for delete using (public.meu_papel() = 'ministerio' and ministerio_id = public.meu_ministerio());

insert into public.ministerios (nome, ordem) values ('Jovens', 1), ('Crianças', 2), ('Mulheres', 3), ('Louvor', 4);
