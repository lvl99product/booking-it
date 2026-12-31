-- no folded corners initial Postgres schema with Clerk Third-Party Auth RLS

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Books table
create table if not exists public.books (
  user_id text not null,
  id text not null,
  title text not null,
  author text not null,
  cover_color text not null,
  cover_url text,
  status text not null check (status in ('reading', 'completed', 'to-read', 'abandoned')),
  start_date text,
  end_date text,
  rating smallint check (rating is null or (rating >= 0 and rating <= 5)),
  thoughts text,
  current_page integer check (current_page is null or current_page >= 0),
  total_pages integer check (total_pages is null or total_pages > 0),
  genres text[] not null default '{}',
  created_at bigint not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists books_user_created_idx on public.books (user_id, created_at desc);

drop trigger if exists books_set_updated_at on public.books;
create trigger books_set_updated_at
  before update on public.books
  for each row execute function public.set_updated_at();

-- 2. Quotes / Highlights table
create table if not exists public.quotes (
  user_id text not null,
  id text not null,
  book_id text not null,
  text text not null,
  chapter text,
  page text,
  notes text,
  tags text[] not null default '{}',
  is_favorite boolean not null default false,
  created_at bigint not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, book_id) references public.books (user_id, id) on delete cascade
);

create index if not exists quotes_user_book_idx on public.quotes (user_id, book_id);
create index if not exists quotes_user_created_idx on public.quotes (user_id, created_at desc);

drop trigger if exists quotes_set_updated_at on public.quotes;
create trigger quotes_set_updated_at
  before update on public.quotes
  for each row execute function public.set_updated_at();

-- 3. Reading goals table
create table if not exists public.reading_goals (
  user_id text not null,
  year integer not null check (year >= 1900 and year <= 2200),
  target integer not null check (target >= 1 and target <= 500),
  updated_at timestamptz not null default now(),
  primary key (user_id, year)
);

drop trigger if exists reading_goals_set_updated_at on public.reading_goals;
create trigger reading_goals_set_updated_at
  before update on public.reading_goals
  for each row execute function public.set_updated_at();

-- 4. User preferences table
create table if not exists public.user_preferences (
  user_id text primary key,
  show_discovery_quotes boolean not null default false,
  onboarded boolean not null default false,
  library_tip_dismissed boolean not null default false,
  bookmarked_prefs jsonb not null default '{}'::jsonb,
  daily_pages jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists user_preferences_set_updated_at on public.user_preferences;
create trigger user_preferences_set_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- Grants: authenticated users only via RLS; revoke anon access
revoke all on public.books, public.quotes, public.reading_goals, public.user_preferences from anon;
grant select, insert, update, delete on public.books, public.quotes, public.reading_goals, public.user_preferences to authenticated;

-- Enable Row Level Security on every exposed table
alter table public.books enable row level security;
alter table public.quotes enable row level security;
alter table public.reading_goals enable row level security;
alter table public.user_preferences enable row level security;

-- RLS Policies: Books
create policy "Users can view their own books"
  on public.books for select to authenticated
  using (((select auth.jwt()) ->> 'sub') = user_id);

create policy "Users can insert their own books"
  on public.books for insert to authenticated
  with check (((select auth.jwt()) ->> 'sub') = user_id);

create policy "Users can update their own books"
  on public.books for update to authenticated
  using (((select auth.jwt()) ->> 'sub') = user_id)
  with check (((select auth.jwt()) ->> 'sub') = user_id);

create policy "Users can delete their own books"
  on public.books for delete to authenticated
  using (((select auth.jwt()) ->> 'sub') = user_id);

-- RLS Policies: Quotes
create policy "Users can view their own quotes"
  on public.quotes for select to authenticated
  using (((select auth.jwt()) ->> 'sub') = user_id);

create policy "Users can insert their own quotes"
  on public.quotes for insert to authenticated
  with check (((select auth.jwt()) ->> 'sub') = user_id);

create policy "Users can update their own quotes"
  on public.quotes for update to authenticated
  using (((select auth.jwt()) ->> 'sub') = user_id)
  with check (((select auth.jwt()) ->> 'sub') = user_id);

create policy "Users can delete their own quotes"
  on public.quotes for delete to authenticated
  using (((select auth.jwt()) ->> 'sub') = user_id);

-- RLS Policies: Reading Goals
create policy "Users can view their own reading goals"
  on public.reading_goals for select to authenticated
  using (((select auth.jwt()) ->> 'sub') = user_id);

create policy "Users can insert their own reading goals"
  on public.reading_goals for insert to authenticated
  with check (((select auth.jwt()) ->> 'sub') = user_id);

create policy "Users can update their own reading goals"
  on public.reading_goals for update to authenticated
  using (((select auth.jwt()) ->> 'sub') = user_id)
  with check (((select auth.jwt()) ->> 'sub') = user_id);

create policy "Users can delete their own reading goals"
  on public.reading_goals for delete to authenticated
  using (((select auth.jwt()) ->> 'sub') = user_id);

-- RLS Policies: User Preferences
create policy "Users can view their own preferences"
  on public.user_preferences for select to authenticated
  using (((select auth.jwt()) ->> 'sub') = user_id);

create policy "Users can insert their own preferences"
  on public.user_preferences for insert to authenticated
  with check (((select auth.jwt()) ->> 'sub') = user_id);

create policy "Users can update their own preferences"
  on public.user_preferences for update to authenticated
  using (((select auth.jwt()) ->> 'sub') = user_id)
  with check (((select auth.jwt()) ->> 'sub') = user_id);

create policy "Users can delete their own preferences"
  on public.user_preferences for delete to authenticated
  using (((select auth.jwt()) ->> 'sub') = user_id);
