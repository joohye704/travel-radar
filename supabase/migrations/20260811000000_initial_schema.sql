create table public.travel_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country text not null,
  category text not null,
  url text not null unique,
  collector_type text not null,
  check_interval integer not null,
  priority text not null,
  active boolean not null default true,
  last_checked_at timestamptz,
  last_success_at timestamptz,
  last_hash text,
  fail_count integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.travel_topics (
  id uuid primary key default gen_random_uuid(),
  topic_key text not null unique,
  country text not null,
  category text not null,
  region text,
  title text not null,
  first_detected_at timestamptz not null,
  last_updated_at timestamptz not null,
  item_count integer not null default 0,
  is_read boolean not null default false,
  is_saved boolean not null default false,
  is_ignored boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.travel_radar_items (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.travel_sources (id),
  topic_id uuid references public.travel_topics (id),
  external_id text,
  title text not null,
  url text not null,
  published_at timestamptz,
  detected_at timestamptz not null default now(),
  content_hash text,
  status text not null,
  event_start date,
  event_end date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index travel_radar_items_topic_id_idx on public.travel_radar_items (topic_id);
create index travel_radar_items_source_id_idx on public.travel_radar_items (source_id);
create index travel_radar_items_detected_at_idx on public.travel_radar_items (detected_at desc);
create index travel_topics_last_updated_at_idx on public.travel_topics (last_updated_at desc);
create index travel_topics_country_category_idx on public.travel_topics (country, category);
create index travel_sources_active_idx on public.travel_sources (active);
