alter table public.travel_radar_items
  add column display_title text,
  add column event_key text,
  add column event_type text,
  add column region text,
  add column details jsonb not null default '{}'::jsonb;

update public.travel_radar_items
set display_title = title
where display_title is null;

alter table public.travel_topics
  add column event_key text,
  add column event_type text,
  add column title_original text,
  add column title_ko text,
  add column details jsonb not null default '{}'::jsonb,
  add column details_ko jsonb not null default '{}'::jsonb,
  add column translation_source_hash text,
  add column translation_status text not null default 'pending'
    check (translation_status in ('pending', 'translated', 'failed')),
  add column translated_at timestamptz;

update public.travel_topics
set title_original = title
where title_original is null;

create index travel_radar_items_event_key_idx
  on public.travel_radar_items (event_key);

create function public.travel_save_radar_item_v02(
  p_source_id uuid,
  p_title text,
  p_display_title text,
  p_url text,
  p_published_at timestamptz,
  p_content_hash text,
  p_event_start date,
  p_event_end date,
  p_event_key text,
  p_event_type text,
  p_region text,
  p_details jsonb,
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
      source_id, external_id, title, display_title, url, published_at, content_hash,
      status, event_start, event_end, event_key, event_type, region, details
    ) values (
      p_source_id,
      case when nullif(trim(p_url), '') is null then p_fingerprint else null end,
      p_title, coalesce(nullif(trim(p_display_title), ''), p_title), coalesce(p_url, ''),
      p_published_at, p_content_hash, v_status, p_event_start, p_event_end,
      nullif(trim(p_event_key), ''), nullif(trim(p_event_type), ''), nullif(trim(p_region), ''),
      coalesce(p_details, '{}'::jsonb)
    )
    returning travel_radar_items.id into item_id;
    return query select item_id, v_status, true, true;
    return;
  end if;

  v_changed := v_item.title is distinct from p_title
    or v_item.display_title is distinct from coalesce(nullif(trim(p_display_title), ''), p_title)
    or v_item.published_at is distinct from p_published_at
    or v_item.content_hash is distinct from p_content_hash
    or v_item.event_start is distinct from p_event_start
    or v_item.event_end is distinct from p_event_end
    or v_item.event_key is distinct from nullif(trim(p_event_key), '')
    or v_item.event_type is distinct from nullif(trim(p_event_type), '')
    or v_item.region is distinct from nullif(trim(p_region), '')
    or v_item.details is distinct from coalesce(p_details, '{}'::jsonb);

  if v_changed then
    v_status := case when p_urgent then 'URGENT' else 'UPDATE' end;
    update public.travel_radar_items
    set external_id = case when nullif(trim(p_url), '') is null then p_fingerprint else null end,
        title = p_title,
        display_title = coalesce(nullif(trim(p_display_title), ''), p_title),
        published_at = p_published_at,
        content_hash = p_content_hash,
        status = v_status,
        event_start = p_event_start,
        event_end = p_event_end,
        event_key = nullif(trim(p_event_key), ''),
        event_type = nullif(trim(p_event_type), ''),
        region = nullif(trim(p_region), ''),
        details = coalesce(p_details, '{}'::jsonb),
        updated_at = now()
    where travel_radar_items.id = v_item.id;
  else
    v_status := v_item.status;
  end if;

  return query select v_item.id, v_status, false, v_changed;
end;
$$;

create function public.travel_group_radar_item_v02(
  p_item_id uuid,
  p_topic_key text,
  p_country text,
  p_category text,
  p_region text,
  p_title text,
  p_detected_at timestamptz,
  p_event_key text,
  p_event_type text,
  p_details jsonb
)
returns table (topic_id uuid, created boolean)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_old_topic public.travel_topics%rowtype;
  v_topic_id uuid;
  v_created boolean;
  v_source_hash text := md5(coalesce(p_title, '') || '|' || coalesce(p_details, '{}'::jsonb)::text);
begin
  select travel_topics.*
  into v_old_topic
  from public.travel_radar_items
  left join public.travel_topics on travel_topics.id = travel_radar_items.topic_id
  where travel_radar_items.id = p_item_id
  for update of travel_radar_items;

  if not found then
    raise exception 'Radar item % not found', p_item_id;
  end if;

  insert into public.travel_topics (
    topic_key, country, category, region, title, title_original, event_key, event_type,
    details, first_detected_at, last_updated_at, item_count,
    is_read, is_saved, is_ignored, translation_source_hash, translation_status
  ) values (
    p_topic_key, p_country, p_category, p_region, p_title, p_title,
    p_event_key, p_event_type, coalesce(p_details, '{}'::jsonb),
    p_detected_at, p_detected_at, 0,
    coalesce(v_old_topic.is_read, false), coalesce(v_old_topic.is_saved, false),
    coalesce(v_old_topic.is_ignored, false), v_source_hash, 'pending'
  )
  on conflict (topic_key) do update set
    country = excluded.country,
    category = excluded.category,
    region = coalesce(excluded.region, travel_topics.region),
    title = case when excluded.last_updated_at >= travel_topics.last_updated_at then excluded.title else travel_topics.title end,
    title_original = case when excluded.last_updated_at >= travel_topics.last_updated_at then excluded.title_original else travel_topics.title_original end,
    event_key = excluded.event_key,
    event_type = excluded.event_type,
    details = case when excluded.last_updated_at >= travel_topics.last_updated_at then excluded.details else travel_topics.details end,
    is_read = travel_topics.is_read or coalesce(v_old_topic.is_read, false),
    is_saved = travel_topics.is_saved or coalesce(v_old_topic.is_saved, false),
    is_ignored = travel_topics.is_ignored or coalesce(v_old_topic.is_ignored, false),
    title_ko = case when travel_topics.translation_source_hash is distinct from v_source_hash then null else travel_topics.title_ko end,
    details_ko = case when travel_topics.translation_source_hash is distinct from v_source_hash then '{}'::jsonb else travel_topics.details_ko end,
    translation_status = case when travel_topics.translation_source_hash is distinct from v_source_hash then 'pending' else travel_topics.translation_status end,
    translated_at = case when travel_topics.translation_source_hash is distinct from v_source_hash then null else travel_topics.translated_at end,
    translation_source_hash = v_source_hash,
    updated_at = now()
  returning travel_topics.id, (xmax = 0) into v_topic_id, v_created;

  update public.travel_radar_items
  set topic_id = v_topic_id, updated_at = now()
  where travel_radar_items.id = p_item_id;

  update public.travel_topics topic
  set item_count = summary.item_count,
      first_detected_at = summary.first_detected_at,
      last_updated_at = summary.last_updated_at,
      updated_at = now()
  from (
    select count(*)::integer as item_count,
           min(detected_at) as first_detected_at,
           max(detected_at) as last_updated_at
    from public.travel_radar_items
    where travel_radar_items.topic_id = v_topic_id
  ) summary
  where topic.id = v_topic_id;

  if v_old_topic.id is not null and v_old_topic.id <> v_topic_id then
    update public.travel_topics topic
    set item_count = summary.item_count,
        first_detected_at = coalesce(summary.first_detected_at, topic.first_detected_at),
        last_updated_at = coalesce(summary.last_updated_at, topic.last_updated_at),
        updated_at = now()
    from (
      select count(*)::integer as item_count,
             min(detected_at) as first_detected_at,
             max(detected_at) as last_updated_at
      from public.travel_radar_items
      where travel_radar_items.topic_id = v_old_topic.id
    ) summary
    where topic.id = v_old_topic.id;

    delete from public.travel_topics
    where id = v_old_topic.id and item_count = 0;
  end if;

  return query select v_topic_id, v_created;
end;
$$;
