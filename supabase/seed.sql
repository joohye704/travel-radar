insert into public.travel_sources (id, name, country, category, url, collector_type, check_interval, priority, active)
values
  ('10000000-0000-4000-8000-000000000001', 'JMA 태풍', 'JP', 'weather', 'https://www.data.jma.go.jp/multi/cyclone/', 'LIST', 15, 'A', true),
  ('10000000-0000-4000-8000-000000000002', 'JMA 경보', 'JP', 'weather', 'https://www.jma.go.jp/bosai/map.html', 'STATE', 15, 'A', true),
  ('10000000-0000-4000-8000-000000000003', 'JMA 지진', 'JP', 'disaster', 'https://www.data.jma.go.jp/multi/quake/', 'LIST', 15, 'A', true),
  ('10000000-0000-4000-8000-000000000004', 'JR East', 'JP', 'transport', 'https://traininfo.jreast.co.jp/train_info/e/', 'STATE', 15, 'A', true),
  ('10000000-0000-4000-8000-000000000005', 'JNTO Events', 'JP', 'festival', 'https://www.japan.travel/en/see-and-do/festivals-and-events/', 'EVENT_LIST', 60, 'B', true),
  ('10000000-0000-4000-8000-000000000006', 'CWA 태풍', 'TW', 'weather', 'https://www.cwa.gov.tw/V8/E/P/Typhoon/', 'STATE', 15, 'A', true),
  ('10000000-0000-4000-8000-000000000007', 'CWA 지진', 'TW', 'disaster', 'https://scweb.cwa.gov.tw/en-us/earthquake/data', 'LIST', 15, 'A', true),
  ('10000000-0000-4000-8000-000000000008', 'Taiwan Tourism Events', 'TW', 'festival', 'https://eng.taiwan.net.tw/m1.aspx?sNo=0002019', 'EVENT_LIST', 60, 'B', true),
  ('10000000-0000-4000-8000-000000000009', 'Taiwan NIA News', 'TW', 'entry', 'https://www.immigration.gov.tw/5475/5478/141457/142068/', 'LIST', 60, 'A', true),
  ('10000000-0000-4000-8000-000000000010', 'TMD Warning', 'TH', 'weather', 'https://www.tmd.go.th/en/warning-and-events/warning-storm', 'LIST', 15, 'A', true),
  ('10000000-0000-4000-8000-000000000011', 'TAT Events', 'TH', 'festival', 'https://www.tourismthailand.org/Search-result/event', 'EVENT_LIST', 60, 'B', true),
  ('10000000-0000-4000-8000-000000000012', 'TAT News', 'TH', 'tourism', 'https://www.tat.or.th/en/public-relations/news-activities', 'LIST', 60, 'B', true),
  ('10000000-0000-4000-8000-000000000013', 'China NIA', 'CN', 'entry', 'https://en.nia.gov.cn/n147418/n147463/index.html', 'LIST', 30, 'A', true),
  ('10000000-0000-4000-8000-000000000014', 'CAAC', 'CN', 'aviation', 'https://www.caac.gov.cn/English/', 'LIST', 30, 'A', true),
  ('10000000-0000-4000-8000-000000000015', 'Shanghai Festivals', 'CN', 'festival', 'https://english.shanghai.gov.cn/en-FestivalsCelebrations/', 'EVENT_LIST', 60, 'B', true)
on conflict (url) do update set
  name = excluded.name,
  country = excluded.country,
  category = excluded.category,
  collector_type = excluded.collector_type,
  check_interval = excluded.check_interval,
  priority = excluded.priority,
  active = excluded.active,
  updated_at = now();
