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
    return query select v_existing_topic_id, false;
    return;
  end if;

  insert into public.travel_topics (
    topic_key,
    country,
    category,
    region,
    title,
    first_detected_at,
    last_updated_at,
    item_count
  )
  values (
    p_topic_key,
    p_country,
    p_category,
    p_region,
    p_title,
    p_detected_at,
    p_detected_at,
    1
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
