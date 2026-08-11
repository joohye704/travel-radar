create unique index if not exists travel_radar_items_source_url_unique
  on public.travel_radar_items (source_id, url)
  where url <> '';

create unique index if not exists travel_radar_items_source_fingerprint_unique
  on public.travel_radar_items (source_id, external_id)
  where external_id is not null;

create or replace function public.travel_save_radar_item(
  p_source_id uuid,
  p_title text,
  p_url text,
  p_published_at timestamptz,
  p_content_hash text,
  p_event_start date,
  p_event_end date,
  p_fingerprint text,
  p_urgent boolean
)
returns table (item_id uuid, item_status text, inserted boolean, changed boolean)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_item public.travel_radar_items%rowtype;
  v_status text;
  v_changed boolean;
begin
  select travel_radar_items.*
  into v_item
  from public.travel_radar_items
  where travel_radar_items.source_id = p_source_id
    and (
      (nullif(trim(p_url), '') is not null and travel_radar_items.url = p_url)
      or
      (nullif(trim(p_url), '') is null and travel_radar_items.external_id = p_fingerprint)
    )
  limit 1
  for update;

  if not found then
    v_status := case when p_urgent then 'URGENT' else 'NEW' end;
    insert into public.travel_radar_items (
      source_id, external_id, title, url, published_at, content_hash, status, event_start, event_end
    ) values (
      p_source_id,
      case when nullif(trim(p_url), '') is null then p_fingerprint else null end,
      p_title,
      coalesce(p_url, ''),
      p_published_at,
      p_content_hash,
      v_status,
      p_event_start,
      p_event_end
    )
    returning travel_radar_items.id into item_id;
    return query select item_id, v_status, true, true;
    return;
  end if;

  v_changed := v_item.title is distinct from p_title
    or v_item.published_at is distinct from p_published_at
    or v_item.content_hash is distinct from p_content_hash
    or v_item.event_start is distinct from p_event_start
    or v_item.event_end is distinct from p_event_end;

  if v_changed then
    v_status := case when p_urgent then 'URGENT' else 'UPDATE' end;
    update public.travel_radar_items
    set external_id = case when nullif(trim(p_url), '') is null then p_fingerprint else null end,
        title = p_title,
        published_at = p_published_at,
        content_hash = p_content_hash,
        status = v_status,
        event_start = p_event_start,
        event_end = p_event_end,
        updated_at = now()
    where travel_radar_items.id = v_item.id;
  else
    v_status := v_item.status;
  end if;

  return query select v_item.id, v_status, false, v_changed;
end;
$$;

create or replace function public.travel_group_radar_item(
  p_item_id uuid,
  p_topic_key text,
  p_country text,
  p_category text,
  p_region text,
  p_title text,
  p_detected_at timestamptz
)
returns table (topic_id uuid, created boolean)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_existing_topic_id uuid;
  v_topic_id uuid;
  v_created boolean;
begin
  select travel_radar_items.topic_id
  into v_existing_topic_id
  from public.travel_radar_items
  where travel_radar_items.id = p_item_id
  for update;

  if not found then
    raise exception 'Radar item % not found', p_item_id;
  end if;

  if v_existing_topic_id is not null then
    update public.travel_topics
    set last_updated_at = greatest(travel_topics.last_updated_at, p_detected_at),
        updated_at = now()
    where travel_topics.id = v_existing_topic_id;
    return query select v_existing_topic_id, false;
    return;
  end if;

  insert into public.travel_topics (
    topic_key, country, category, region, title, first_detected_at, last_updated_at, item_count
  ) values (
    p_topic_key, p_country, p_category, p_region, p_title, p_detected_at, p_detected_at, 1
  )
  on conflict (topic_key) do update set
    item_count = travel_topics.item_count + 1,
    last_updated_at = greatest(travel_topics.last_updated_at, excluded.last_updated_at),
    updated_at = now()
  returning travel_topics.id, (xmax = 0) into v_topic_id, v_created;

  update public.travel_radar_items
  set topic_id = v_topic_id,
      updated_at = now()
  where travel_radar_items.id = p_item_id;

  return query select v_topic_id, v_created;
end;
$$;
