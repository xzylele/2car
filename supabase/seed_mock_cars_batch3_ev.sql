-- ============================================================================
-- 2car: Mockup Data Seed Batch 3 (+30 Thai-Market EVs + 14 Diverse Sellers)
-- Brands: BYD, Deepal, Zeekr, XPeng, AION, Chery, JAECOO
-- ============================================================================
-- วิธีใช้ใน Supabase SQL Editor:
--   1. ลบโค้ดเก่าในหน้า SQL Editor ออกให้ว่าง (Ctrl+A -> Backspace)
--   2. วางโค้ดไฟล์นี้ทั้งหมด (Ctrl+V)
--   3. คลิกเมาส์ที่ว่าง 1 ครั้งเพื่อไม่ให้มีข้อความถูกคลุมดำ (Highlight)
--   4. กดปุ่ม Run (ปุ่มสีเขียวต้องเขียนว่า "Run" ไม่ใช่ "Run selected")
-- ============================================================================

begin;

insert into public.brands (name, slug) values
  ('BYD', 'byd'),
  ('Deepal', 'deepal'),
  ('Zeekr', 'zeekr'),
  ('XPeng', 'xpeng'),
  ('AION', 'aion'),
  ('Chery', 'chery'),
  ('JAECOO', 'jaecoo')
on conflict (slug) do nothing;

do $$
declare
  v_instance uuid := coalesce(
    (select instance_id from auth.users limit 1),
    '00000000-0000-0000-0000-000000000000'::uuid
  );
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at
  ) values
    (v_instance, '11111111-1111-4111-8111-000000000007', 'authenticated', 'authenticated', 'mock-evmall@2car.local', '', now() - interval '210 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"EV Mall พระราม 9"}'::jsonb, now() - interval '210 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000008', 'authenticated', 'authenticated', 'mock-voltauto@2car.local', '', now() - interval '195 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"โวลต์ ออโต้ แกลเลอรี บางนา"}'::jsonb, now() - interval '195 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000009', 'authenticated', 'authenticated', 'mock-greendrive@2car.local', '', now() - interval '160 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"กรีนไดรฟ์ อีวี พัทยา"}'::jsonb, now() - interval '160 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000010', 'authenticated', 'authenticated', 'mock-phuketev@2car.local', '', now() - interval '130 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"ภูเก็ต อีวี คาร์เซ็นเตอร์"}'::jsonb, now() - interval '130 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000011', 'authenticated', 'authenticated', 'mock-nextgen@2car.local', '', now() - interval '110 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"เน็กซ์เจน ออโต้ รังสิต"}'::jsonb, now() - interval '110 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000012', 'authenticated', 'authenticated', 'mock-digitalhy@2car.local', '', now() - interval '145 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"ดิจิทัล มอเตอร์ หาดใหญ่"}'::jsonb, now() - interval '145 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000013', 'authenticated', 'authenticated', 'mock-kittipong@2car.local', '', now() - interval '88 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"คุณกิตติพงศ์ วัฒนากุล"}'::jsonb, now() - interval '88 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000014', 'authenticated', 'authenticated', 'mock-natnicha@2car.local', '', now() - interval '72 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"คุณณัฐนิชา ศิริโชติ"}'::jsonb, now() - interval '72 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000015', 'authenticated', 'authenticated', 'mock-supakorn@2car.local', '', now() - interval '105 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"นพ.ศุภกร จันทร์เพ็ญ"}'::jsonb, now() - interval '105 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000016', 'authenticated', 'authenticated', 'mock-waranya@2car.local', '', now() - interval '64 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"คุณวรัญญา พงศ์พิพัฒน์"}'::jsonb, now() - interval '64 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000017', 'authenticated', 'authenticated', 'mock-peerapol@2car.local', '', now() - interval '53 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"คุณพีรพล ธนกิจ"}'::jsonb, now() - interval '53 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000018', 'authenticated', 'authenticated', 'mock-chonticha@2car.local', '', now() - interval '47 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"คุณชลธิชา อัศวรักษ์"}'::jsonb, now() - interval '47 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000019', 'authenticated', 'authenticated', 'mock-akkaradet@2car.local', '', now() - interval '39 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"คุณอัครเดช ภูมิพัฒน์"}'::jsonb, now() - interval '39 days', now()),
    (v_instance, '11111111-1111-4111-8111-000000000020', 'authenticated', 'authenticated', 'mock-pimchanok@2car.local', '', now() - interval '28 days', '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"คุณพิมพ์ชนก เลิศวิไล"}'::jsonb, now() - interval '28 days', now())
  on conflict (id) do nothing;

  insert into public.profiles (id, display_name, phone, line_id, province, role, verified_at, created_at)
  values
    ('11111111-1111-4111-8111-000000000007', 'EV Mall พระราม 9 (ศูนย์รวมรถไฟฟ้าคัดสภาพ)', '081-909-7707', 'evmall.rama9', 'กรุงเทพมหานคร', 'dealer', now() - interval '150 days', now() - interval '210 days'),
    ('11111111-1111-4111-8111-000000000008', 'โวลต์ ออโต้ แกลเลอรี บางนา', '089-456-8808', 'voltautogallery', 'สมุทรปราการ', 'dealer', now() - interval '120 days', now() - interval '195 days'),
    ('11111111-1111-4111-8111-000000000009', 'กรีนไดรฟ์ อีวี พัทยา (GreenDrive EV)', '086-332-9909', 'greendrive.ev', 'ชลบุรี', 'dealer', now() - interval '95 days', now() - interval '160 days'),
    ('11111111-1111-4111-8111-000000000010', 'ภูเก็ต อีวี คาร์เซ็นเตอร์', '084-775-1010', 'phuketevcar', 'ภูเก็ต', 'dealer', now() - interval '70 days', now() - interval '130 days'),
    ('11111111-1111-4111-8111-000000000011', 'เน็กซ์เจน ออโต้ รังสิต', '083-618-1111', 'nextgen.rangsit', 'ปทุมธานี', 'dealer', null, now() - interval '110 days'),
    ('11111111-1111-4111-8111-000000000012', 'ดิจิทัล มอเตอร์ หาดใหญ่', '088-554-1212', 'digitalmotor.hy', 'สงขลา', 'dealer', now() - interval '85 days', now() - interval '145 days'),
    ('11111111-1111-4111-8111-000000000013', 'คุณกิตติพงศ์ วัฒนากุล', '091-234-1313', 'kittipong.ev', 'กรุงเทพมหานคร', 'user', null, now() - interval '88 days'),
    ('11111111-1111-4111-8111-000000000014', 'คุณณัฐนิชา ศิริโชติ', '092-887-1414', 'natnicha.s', 'นนทบุรี', 'user', null, now() - interval '72 days'),
    ('11111111-1111-4111-8111-000000000015', 'นพ.ศุภกร จันทร์เพ็ญ', '081-555-1515', 'dr.supakorn', 'เชียงใหม่', 'user', null, now() - interval '105 days'),
    ('11111111-1111-4111-8111-000000000016', 'คุณวรัญญา พงศ์พิพัฒน์', '095-412-1616', 'waranya.p', 'ระยอง', 'user', null, now() - interval '64 days'),
    ('11111111-1111-4111-8111-000000000017', 'คุณพีรพล ธนกิจ', '089-119-1717', 'peerapol.tk', 'นครปฐม', 'user', null, now() - interval '53 days'),
    ('11111111-1111-4111-8111-000000000018', 'คุณชลธิชา อัศวรักษ์', '094-663-1818', 'chonticha.a', 'นครราชสีมา', 'user', null, now() - interval '47 days'),
    ('11111111-1111-4111-8111-000000000019', 'คุณอัครเดช ภูมิพัฒน์', '087-303-1919', 'akkaradet.kk', 'ขอนแก่น', 'user', null, now() - interval '39 days'),
    ('11111111-1111-4111-8111-000000000020', 'คุณพิมพ์ชนก เลิศวิไล', '096-982-2020', 'pimchanok.lw', 'กรุงเทพมหานคร', 'user', null, now() - interval '28 days')
  on conflict (id) do update set
    display_name = excluded.display_name,
    phone        = excluded.phone,
    line_id      = excluded.line_id,
    province     = excluded.province,
    role         = excluded.role,
    verified_at  = excluded.verified_at;
exception when others then
  raise notice 'Skipping batch 3 auth.users creation (%): falling back to existing profiles.', sqlerrm;
end $$;

do $$
declare
  fallback uuid := (select id from public.profiles order by created_at asc limit 1);
  s7  uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000007'), fallback);
  s8  uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000008'), fallback);
  s9  uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000009'), fallback);
  s10 uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000010'), fallback);
  s11 uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000011'), fallback);
  s12 uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000012'), fallback);
  s13 uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000013'), fallback);
  s14 uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000014'), fallback);
  s15 uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000015'), fallback);
  s16 uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000016'), fallback);
  s17 uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000017'), fallback);
  s18 uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000018'), fallback);
  s19 uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000019'), fallback);
  s20 uuid := coalesce((select id from public.profiles where id = '11111111-1111-4111-8111-000000000020'), fallback);
begin
  if fallback is null then
    raise exception 'ไม่พบผู้ใช้ใน public.profiles กรุณาสมัครสมาชิกบนหน้าเว็บอย่างน้อย 1 บัญชีก่อนรัน Seed';
  end if;

  delete from public.car_images
  where car_id in (
    select ('22222222-2222-4222-8222-' || lpad(gs::text, 12, '0'))::uuid
    from generate_series(55, 84) as gs
  );

  insert into public.cars (
    id, seller_id, brand_id, model, sub_model, year, price, mileage,
    transmission, fuel, body_type, color, province, description,
    status, view_count, created_at, listed_at
  )
  select
    v.id::uuid,
    v.seller_id,
    b.id,
    v.model,
    v.sub_model,
    v.year,
    v.initial_price,
    v.mileage,
    v.transmission::public.transmission,
    v.fuel::public.fuel_type,
    v.body_type::public.body_type,
    v.color,
    v.province,
    v.description,
    v.status::public.car_status,
    v.view_count,
    now() - (v.hours_ago || ' hours')::interval,
    now() - (v.hours_ago || ' hours')::interval
  from (
    values
      ('22222222-2222-4222-8222-000000000055', s7, 'byd', 'Sealion 7', 'AWD Performance 82.5 kWh', 2025, 1249000, 5800, 'auto', 'ev', 'suv', 'ฟ้า', 'กรุงเทพมหานคร',
       E'SUV Coupe ไฟฟ้าตัวท็อป 530 แรงม้า 0-100 ใน 4.5 วินาที สีฟ้า Atlantis Grey ยอดฮิต\nแบตเตอรี่ SOH 100% เคลือบแก้วแล้ว แถม Wallbox + สาย V2L ครบชุด', 'active', 1120, 1),
      ('22222222-2222-4222-8222-000000000056', s14, 'byd', 'Sealion 7', 'Premium RWD 82.5 kWh', 2025, 1089000, 7400, 'auto', 'ev', 'suv', 'ขาว', 'นนทบุรี',
       E'รถบ้านมือเดียว ใช้รับส่งลูกในเมือง วิ่งไกล 567 กม./ชาร์จ เครื่องเสียง Dynaudio 12 ตำแหน่ง\nหลังคากระจกพร้อมม่านบังแดดไฟฟ้าในตัว สภาพใหม่เหมือนออกจากโชว์รูม', 'active', 784, 5),
      ('22222222-2222-4222-8222-000000000057', s8, 'byd', 'Sealion 6', 'DM-i Super Hybrid Dynamic', 2024, 839000, 11200, 'auto', 'hybrid', 'suv', 'ขาว', 'สมุทรปราการ',
       E'Plug-in Hybrid วิ่งไฟฟ้าล้วนได้ 95 กม. น้ำมัน+ไฟฟ้ารวมไกลกว่า 1,000 กม. หายห่วงเวลาเดินทางไกล\nกล้อง 360 องศา เบาะปรับไฟฟ้าคู่หน้า วอร์แรนตีศูนย์ Rêver ครบ', 'active', 659, 9),
      ('22222222-2222-4222-8222-000000000058', s7, 'byd', 'Denza D9', 'Performance AWD 103.3 kWh', 2025, 2490000, 6200, 'auto', 'ev', 'van', 'ดำ', 'กรุงเทพมหานคร',
       E'MPV ไฟฟ้าหรูระดับเฟิร์สคลาส เบาะแถวสองนวดไฟฟ้า 10 จุด + ตู้เย็นร้อน-เย็นในตัว + เครื่องเสียง Dynaudio\nช่วงล่างถุงลม DiSus-C นุ่มเงียบสุดๆ รถศูนย์ไทย ไมล์แท้ 6,xxx กม.', 'active', 1340, 13),
      ('22222222-2222-4222-8222-000000000059', s18, 'byd', 'Atto 3', 'Dynamic 50.25 kWh (MY2024)', 2024, 629000, 14800, 'auto', 'ev', 'suv', 'เทา', 'นครราชสีมา',
       E'โฉม MY2024 เสา C สีดำ จอกลางใหญ่ 15.6 นิ้ว ยาง Continental จากโรงงาน\nเจ้าของขายเอง ชาร์จ AC ที่บ้านตลอด ไม่เคยชนแม้แต่ชิ้นเดียว', 'active', 542, 18),
      ('22222222-2222-4222-8222-000000000060', s13, 'deepal', 'S07', 'Long Range 66.8 kWh', 2024, 919000, 15400, 'auto', 'ev', 'suv', 'เทา', 'กรุงเทพมหานคร',
       E'ดีไซน์สปอร์ตประตูไร้กรอบ Frameless จอ Sunflower หันหาคนขับได้ + AR-HUD บนกระจกหน้า\nขับหลังบาลานซ์ดีมาก นัดดูรถแถวลาดพร้าว-เลียบด่วนได้เลยครับ', 'active', 895, 2),
      ('22222222-2222-4222-8222-000000000061', s9, 'deepal', 'L07', 'S Fastback 66.8 kWh', 2024, 869000, 12900, 'auto', 'ev', 'sedan', 'ขาว', 'ชลบุรี',
       E'ซีดานท้ายลาด Fastback ฝาท้ายเปิดกว้างแบบ Liftback ประตูไร้กรอบ ล้อ 19 นิ้ว\nวิ่งไกล 540 กม./ชาร์จ สุขภาพแบต 99% มีใบตรวจสภาพแบตเตอรี่จากศูนย์ครบ', 'active', 638, 12),
      ('22222222-2222-4222-8222-000000000062', s7, 'deepal', 'E07', 'Performance AWD Multitruck', 2025, 1690000, 4100, 'auto', 'ev', 'pickup', 'เทา', 'กรุงเทพมหานคร',
       E'นวัตกรรม SUV แปลงร่างเป็นกระบะได้ด้วยปุ่มเดียว มอเตอร์คู่ 598 แรงม้า ช่วงล่างถุงลมปรับสูง-ต่ำได้\nสถาปัตยกรรม 800V ชาร์จไวมาก รถเดโมผู้บริหาร สภาพ 99%', 'reserved', 1290, 21),
      ('22222222-2222-4222-8222-000000000063', s11, 'deepal', 'S05', 'Max EV 56.1 kWh', 2025, 739000, 6800, 'auto', 'ev', 'suv', 'ฟ้า', 'ปทุมธานี',
       E'คอมแพ็กต์ SUV ไฟฟ้ารุ่นใหม่ล่าสุด คล่องตัว ห้องโดยสารกว้างเกินตัว เบาะคู่หน้าปรับไฟฟ้าพร้อมที่พักน่อง Queen Seat\nไมล์เพียง 6,xxx กม. วอร์แรนตีแบตเตอรี่ 8 ปีเต็ม', 'active', 715, 29),
      ('22222222-2222-4222-8222-000000000064', s20, 'zeekr', 'X', 'Flagship AWD 428 HP', 2024, 1099000, 9200, 'auto', 'ev', 'suv', 'เขียว', 'กรุงเทพมหานคร',
       E'รุ่นท็อปสุด Flagship มอเตอร์คู่ 428 แรงม้า เครื่องเสียง Yamaha 13 ตำแหน่ง สีเขียว Pine Green สวยหรู\nผู้หญิงใช้เองคนเดียว จอดคอนโดในร่มตลอด เคลือบฟิล์มใสกันรอยรอบคันแล้ว', 'active', 944, 3),
      ('22222222-2222-4222-8222-000000000065', s8, 'zeekr', '009', 'Flagship AWD 6-Seater 116 kWh', 2024, 2790000, 8100, 'auto', 'ev', 'van', 'ดำ', 'สมุทรปราการ',
       E'MPV ไฟฟ้าระดับอัลตราลักชัวรี เบาะ Sofaro หนัง Nappa แท้ จอเพดาน OLED 17 นิ้ว เครื่องเสียง Yamaha 30 ลำโพง\n544 แรงม้า ช่วงล่างถุงลมคู่ นุ่มเงียบที่สุดในคลาส รถศูนย์ Zeekr Thailand', 'active', 1480, 15),
      ('22222222-2222-4222-8222-000000000066', s7, 'zeekr', '7X', 'Performance AWD 800V 100 kWh', 2025, 1650000, 3900, 'auto', 'ev', 'suv', 'ขาว', 'กรุงเทพมหานคร',
       E'SUV พรีเมียมแพลตฟอร์ม 800V ชาร์จ DC 10-80% ใน 15 นาที มอเตอร์คู่ 637 แรงม้า\nม่านบังแดดไฟฟ้าประตูหลัง + โต๊ะพับไฟฟ้า สภาพป้ายแดงไร้ริ้วรอย', 'active', 1065, 24),
      ('22222222-2222-4222-8222-000000000067', s15, 'zeekr', '001', 'AWD WE Shooting Brake 100 kWh', 2024, 1790000, 11500, 'auto', 'ev', 'hatchback', 'ขาว', 'เชียงใหม่',
       E'สปอร์ต Shooting Brake หายาก สีขาวหลังคาดำ ประตูดูดอัตโนมัติทั้ง 4 บาน ช่วงล่างถุงลม\nคุณหมอใช้เอง ถนอมรถมาก ยางเต็ม ประวัติเช็กระยะครบ', 'active', 872, 34),
      ('22222222-2222-4222-8222-000000000068', s10, 'zeekr', '007', 'Long Range 800V Sedan', 2024, 1390000, 10400, 'auto', 'ev', 'sedan', 'ฟ้า', 'ภูเก็ต',
       E'ซีดานไฟฟ้าเทคโนโลยี 800V ไฟหน้าอัจฉริยะ Zeekr Stargate ระบบช่วยขับขี่ LiDAR เต็มระบบ\nภายในหนัง Nappa สะอาดใหม่ พร้อมส่งมอบทั่วประเทศ', 'active', 693, 44),
      ('22222222-2222-4222-8222-000000000069', s8, 'xpeng', 'G6', 'Long Range 87.5 kWh 800V', 2024, 1349000, 8700, 'auto', 'ev', 'suv', 'เทา', 'สมุทรปราการ',
       E'รุ่นท็อป Long Range วิ่งไกล 625 กม. แพลตฟอร์ม 800V SiC ชาร์จเร็วพิเศษถึง 280 kW\nระบบช่วยจอดอัตโนมัติแม่นยำมาก สั่งขยับรถเข้า-ออกซองผ่านมือถือได้เลย', 'active', 1105, 4),
      ('22222222-2222-4222-8222-000000000070', s7, 'xpeng', 'X9', 'Ultra Long Range 101.5 kWh', 2025, 2550000, 5200, 'auto', 'ev', 'van', 'ฟ้า', 'กรุงเทพมหานคร',
       E'MPV ไฟฟ้าอัจฉริยะ มีระบบเลี้ยวล้อหลัง วงเลี้ยวแคบขับง่ายเหมือนรถเก๋ง เบาะแถว 3 พับราบเรียบด้วยไฟฟ้า\nจอความบันเทิง 21.4 นิ้ว + ตู้เย็นในตัว รถศูนย์ XPeng Thailand แท้', 'reserved', 1245, 17),
      ('22222222-2222-4222-8222-000000000071', s13, 'xpeng', 'P7+', 'Long Range AI Fastback', 2025, 1290000, 6400, 'auto', 'ev', 'sedan', 'ขาว', 'กรุงเทพมหานคร',
       E'ฟาสต์แบ็กไฟฟ้าห้องโดยสารกว้างระดับ D-Segment เบาะนวด+ระบายอากาศทั้งหน้าและหลัง\nระบบช่วยเหลือการขับขี่อัจฉริยะ XNGP ลื่นไหลมาก เจ้าของขายเองเพราะได้รถประจำตำแหน่ง', 'active', 768, 31),
      ('22222222-2222-4222-8222-000000000072', s9, 'xpeng', 'G9', 'AWD Performance 98 kWh', 2024, 1890000, 13200, 'auto', 'ev', 'suv', 'ขาว', 'ชลบุรี',
       E'แฟล็กชิป SUV ไฟฟ้า 551 แรงม้า ช่วงล่างถุงลม Dual-Chamber จอคู่หน้าสำหรับผู้โดยสาร + เครื่องเสียง Dynaudio Xopera\nสภาพสวยกริ๊บ เช็กสภาพ 180 จุดพร้อมรับประกันหลังการขาย', 'active', 654, 46),
      ('22222222-2222-4222-8222-000000000073', s17, 'aion', 'Y Plus', '490 Elite 63.2 kWh', 2024, 659000, 16500, 'auto', 'ev', 'suv', 'ฟ้า', 'นครปฐม',
       E'ห้องโดยสารกว้างมาก เบาะหน้าพับราบเป็นเตียงนอนดูหนังแคมป์ปิ้งได้ ประตูหลังเปิดกว้างเกือบ 90 องศา\nเจ้าของขายเปลี่ยนรุ่น แถม Wallbox 7kW และประกันชั้น 1 เหลือ 7 เดือน', 'active', 619, 7),
      ('22222222-2222-4222-8222-000000000074', s11, 'aion', 'ES', '55.2 kWh Electric Sedan', 2024, 529000, 21000, 'auto', 'ev', 'sedan', 'เงิน', 'ปทุมธานี',
       E'ซีดานไฟฟ้าตัวถังใหญ่ นั่งหลังสบาย ท้ายเก็บสัมภาระจุใจ ค่าบำรุงรักษาต่ำมาก\nเหมาะใช้ขับทำงานทุกวัน ประหยัดค่าน้ำมันเดือนละเป็นหมื่น รถบ้านแท้ไม่ใช่รถแท็กซี่', 'active', 485, 25),
      ('22222222-2222-4222-8222-000000000075', s12, 'aion', 'V', '602 Luxury (Gen 2)', 2025, 899000, 4800, 'auto', 'ev', 'suv', 'เทา', 'สงขลา',
       E'All-New AION V โฉมใหม่ วิ่งไกล 602 กม. มีตู้เย็นแช่แข็ง -15 ถึงอุ่นร้อน 50 องศาในคอนโซลกลาง!\nเบาะนวดไฟฟ้า 8 จุด สีเทาหลังคาขาวทูโทน สภาพป้ายแดง', 'active', 812, 36),
      ('22222222-2222-4222-8222-000000000076', s10, 'aion', 'HYPTEC HT', '620 Luxury Gullwing Doors', 2024, 1549000, 7900, 'auto', 'ev', 'suv', 'เขียว', 'ภูเก็ต',
       E'รุ่นท็อปประตูปีกนก Gullwing เปิด-ปิดไฟฟ้าพร้อมเซนเซอร์กันชนรอบทิศทาง เบาะหลังปรับนอนพร้อมที่วางเท้า\nเครื่องเสียง Dolby Atmos 22 ลำโพง หรูหราสะดุดตาทุกมุมมอง', 'active', 1175, 49),
      ('22222222-2222-4222-8222-000000000077', s8, 'aion', 'HYPTEC GT', '710 Scissor Doors Edition', 2024, 1590000, 9100, 'auto', 'ev', 'sedan', 'ฟ้า', 'สมุทรปราการ',
       E'สปอร์ตซีดานไฟฟ้าประตูปีกผีเสื้อ Scissor Doors สปอยเลอร์หลังยกไฟฟ้าอัตโนมัติ ค่าสัมประสิทธิ์แรงเสียดทานต่ำเพียง 0.197 Cd\nวิ่งไกลสุด 710 กม. หายาก สภาพสวยสมบูรณ์ 100%', 'active', 930, 60),
      ('22222222-2222-4222-8222-000000000078', s16, 'chery', 'OMODA C5 EV', 'Long Range Max 61 kWh', 2024, 739000, 11900, 'auto', 'ev', 'suv', 'ขาว', 'ระยอง',
       E'รุ่นท็อป Long Range Max วิ่งไกล 505 กม. จอโค้งคู่ 24.6 นิ้ว ลำโพง Sony + ซันรูฟ\nเจ้าของขายเอง ดูแลดีมาก ฟิล์มเซรามิก Midas รอบคัน พร้อมโอนทันที', 'active', 576, 10),
      ('22222222-2222-4222-8222-000000000079', s11, 'chery', 'eQ7', '67.12 kWh Aluminum Body EV', 2024, 769000, 13400, 'auto', 'ev', 'suv', 'ฟ้า', 'ปทุมธานี',
       E'SUV ไฟฟ้าโครงสร้างอะลูมิเนียมน้ำหนักเบา ไม่เป็นสนิม ขับเคลื่อนล้อหลัง วิ่งไกล 512 กม.\nสีฟ้าหลังคาดำทูโทน เบาะหน้าปรับเอนนวดไฟฟ้า นุ่มสบายคุ้มราคา', 'active', 462, 38),
      ('22222222-2222-4222-8222-000000000080', s15, 'chery', 'V23', 'iCAR 4WD Off-Road Boxy EV', 2025, 859000, 4300, 'auto', 'ev', 'suv', 'เขียว', 'เชียงใหม่',
       E'รถไฟฟ้าทรงกล่องสไตล์เรโทร-ออฟโรด ขับเคลื่อน 4 ล้อ มุมไต่-มุมจากสูง ลุยแคมป์ปิ้งได้จริง\nสีเขียวขี้ม้าสุดเท่ แต่งแร็คหลังคาพร้อมทริป ไมล์น้อย 4,xxx กม.', 'active', 988, 52),
      ('22222222-2222-4222-8222-000000000081', s19, 'chery', 'Tiggo 8 Pro', '2.0 PHEV e+ 7 ที่นั่ง', 2024, 929000, 18600, 'auto', 'hybrid', 'suv', 'ฟ้า', 'ขอนแก่น',
       E'SUV 7 ที่นั่ง Plug-in Hybrid 326 แรงม้า วิ่งไฟฟ้าในเมืองประหยัด วิ่งทางไกลไม่ต้องรอชาร์จ\nภายในหรูหรา จอคู่ ลำโพง Sony กล้อง 540 องศา มือเดียวออกศูนย์', 'active', 514, 68),
      ('22222222-2222-4222-8222-000000000082', s9, 'jaecoo', '6 EV', 'Long Range 4WD Phantom Black', 2024, 1089000, 8800, 'auto', 'ev', 'suv', 'ดำ', 'ชลบุรี',
       E'ออฟโรดไฟฟ้าทรง Boxy สุดเท่ โครงสร้างอะลูมิเนียม มอเตอร์คู่ 4WD 279 แรงม้า 6 โหมดลุย\nแร็ปดำด้าน Phantom Matte สวยดุ เครื่องเสียง Infinity 12 ลำโพง + หลังคาแก้ว', 'active', 1042, 6),
      ('22222222-2222-4222-8222-000000000083', s19, 'jaecoo', '6 EV', 'Long Range 2WD 65.7 kWh', 2025, 929000, 6100, 'auto', 'ev', 'suv', 'เงิน', 'ขอนแก่น',
       E'สีเงินหลังคาดำทูโทน ขับสนุก มุมมองสูงโปร่งทัศนวิสัยดีมาก กล้องรอบคันแบบโปร่งใสเห็นใต้ท้องรถ\nเจ้าของขายเอง ไมล์แท้ 6,xxx กม. แถม Home Charger ยังไม่ได้ติดตั้ง', 'reserved', 746, 27),
      ('22222222-2222-4222-8222-000000000084', s12, 'jaecoo', '7', '1.5T SHS Super Hybrid Max', 2025, 969000, 5500, 'auto', 'hybrid', 'suv', 'ขาว', 'สงขลา',
       E'Super Hybrid System (PHEV) รุ่นท็อป Max วิ่งรวมไกลกว่า 1,300 กม./ถัง ชาร์จ DC Fast Charge ได้!\nจอกลางแนวตั้ง 14.8 นิ้ว + HUD ลำโพง Sony สภาพเหมือนป้ายแดง', 'active', 823, 41)
  ) as v(
    id, seller_id, brand_slug, model, sub_model, year, initial_price, mileage,
    transmission, fuel, body_type, color, province, description, status, view_count, hours_ago
  )
  join public.brands b on b.slug = v.brand_slug
  on conflict (id) do update set
    seller_id        = excluded.seller_id,
    brand_id         = excluded.brand_id,
    model            = excluded.model,
    sub_model        = excluded.sub_model,
    year             = excluded.year,
    price            = excluded.price,
    previous_price   = null,
    price_dropped_at = null,
    mileage          = excluded.mileage,
    transmission     = excluded.transmission,
    fuel             = excluded.fuel,
    body_type        = excluded.body_type,
    color            = excluded.color,
    province         = excluded.province,
    description      = excluded.description,
    status           = excluded.status,
    view_count       = excluded.view_count,
    created_at       = excluded.created_at,
    listed_at        = excluded.listed_at;
end $$;

update public.cars set price = 869000  where id = '22222222-2222-4222-8222-000000000060';
update public.cars set price = 1049000 where id = '22222222-2222-4222-8222-000000000064';
update public.cars set price = 1289000 where id = '22222222-2222-4222-8222-000000000069';
update public.cars set price = 1459000 where id = '22222222-2222-4222-8222-000000000076';
update public.cars set price = 699000  where id = '22222222-2222-4222-8222-000000000078';
update public.cars set price = 1029000 where id = '22222222-2222-4222-8222-000000000082';

insert into public.car_images (car_id, storage_path, sort_order) values
  ('22222222-2222-4222-8222-000000000055'::uuid, '/mock/cars/ev-byd-sealion7-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000055'::uuid, '/mock/cars/ev-byd-sealion7-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000055'::uuid, '/mock/cars/ev-byd-sealion7-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000056'::uuid, '/mock/cars/ev-byd-sealion7-rwd-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000056'::uuid, '/mock/cars/ev-byd-sealion7-rwd-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000057'::uuid, '/mock/cars/ev-byd-sealion6-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000057'::uuid, '/mock/cars/ev-byd-sealion6-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000057'::uuid, '/mock/cars/ev-byd-sealion6-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000058'::uuid, '/mock/cars/ev-byd-denzad9-3.jpg', 0),
  ('22222222-2222-4222-8222-000000000058'::uuid, '/mock/cars/ev-byd-denzad9-1.jpg', 1),
  ('22222222-2222-4222-8222-000000000058'::uuid, '/mock/cars/ev-byd-denzad9-2.jpg', 2),
  ('22222222-2222-4222-8222-000000000059'::uuid, '/mock/cars/ev-byd-atto3-b-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000059'::uuid, '/mock/cars/ev-byd-atto3-b-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000059'::uuid, '/mock/cars/ev-byd-atto3-b-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000060'::uuid, '/mock/cars/ev-deepal-s07-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000060'::uuid, '/mock/cars/ev-deepal-s07-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000060'::uuid, '/mock/cars/ev-deepal-s07-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000061'::uuid, '/mock/cars/ev-deepal-l07-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000061'::uuid, '/mock/cars/ev-deepal-l07-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000061'::uuid, '/mock/cars/ev-deepal-l07-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000062'::uuid, '/mock/cars/ev-deepal-e07-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000062'::uuid, '/mock/cars/ev-deepal-e07-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000062'::uuid, '/mock/cars/ev-deepal-e07-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000063'::uuid, '/mock/cars/ev-deepal-s05-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000063'::uuid, '/mock/cars/ev-deepal-s05-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000063'::uuid, '/mock/cars/ev-deepal-s05-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000064'::uuid, '/mock/cars/ev-zeekr-x-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000064'::uuid, '/mock/cars/ev-zeekr-x-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000064'::uuid, '/mock/cars/ev-zeekr-x-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000065'::uuid, '/mock/cars/ev-zeekr-009-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000065'::uuid, '/mock/cars/ev-zeekr-009-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000065'::uuid, '/mock/cars/ev-zeekr-009-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000066'::uuid, '/mock/cars/ev-zeekr-7x-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000066'::uuid, '/mock/cars/ev-zeekr-7x-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000066'::uuid, '/mock/cars/ev-zeekr-7x-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000067'::uuid, '/mock/cars/ev-zeekr-001-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000067'::uuid, '/mock/cars/ev-zeekr-001-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000067'::uuid, '/mock/cars/ev-zeekr-001-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000068'::uuid, '/mock/cars/ev-zeekr-007-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000068'::uuid, '/mock/cars/ev-zeekr-007-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000068'::uuid, '/mock/cars/ev-zeekr-007-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000069'::uuid, '/mock/cars/ev-xpeng-g6-3.jpg', 0),
  ('22222222-2222-4222-8222-000000000069'::uuid, '/mock/cars/ev-xpeng-g6-1.jpg', 1),
  ('22222222-2222-4222-8222-000000000069'::uuid, '/mock/cars/ev-xpeng-g6-2.jpg', 2),
  ('22222222-2222-4222-8222-000000000070'::uuid, '/mock/cars/ev-xpeng-x9-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000070'::uuid, '/mock/cars/ev-xpeng-x9-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000070'::uuid, '/mock/cars/ev-xpeng-x9-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000071'::uuid, '/mock/cars/ev-xpeng-p7-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000071'::uuid, '/mock/cars/ev-xpeng-p7-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000071'::uuid, '/mock/cars/ev-xpeng-p7-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000072'::uuid, '/mock/cars/ev-xpeng-g9-2.jpg', 0),
  ('22222222-2222-4222-8222-000000000072'::uuid, '/mock/cars/ev-xpeng-g9-1.jpg', 1),
  ('22222222-2222-4222-8222-000000000072'::uuid, '/mock/cars/ev-xpeng-g9-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000073'::uuid, '/mock/cars/ev-aion-yplus-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000073'::uuid, '/mock/cars/ev-aion-yplus-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000073'::uuid, '/mock/cars/ev-aion-yplus-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000074'::uuid, '/mock/cars/ev-aion-es-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000074'::uuid, '/mock/cars/ev-aion-es-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000074'::uuid, '/mock/cars/ev-aion-es-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000075'::uuid, '/mock/cars/ev-aion-v-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000075'::uuid, '/mock/cars/ev-aion-v-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000075'::uuid, '/mock/cars/ev-aion-v-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000076'::uuid, '/mock/cars/ev-aion-hyptec-ht-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000076'::uuid, '/mock/cars/ev-aion-hyptec-ht-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000076'::uuid, '/mock/cars/ev-aion-hyptec-ht-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000077'::uuid, '/mock/cars/ev-aion-hyptec-gt-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000077'::uuid, '/mock/cars/ev-aion-hyptec-gt-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000077'::uuid, '/mock/cars/ev-aion-hyptec-gt-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000078'::uuid, '/mock/cars/ev-chery-omoda-c5-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000078'::uuid, '/mock/cars/ev-chery-omoda-c5-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000078'::uuid, '/mock/cars/ev-chery-omoda-c5-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000079'::uuid, '/mock/cars/ev-chery-eq7-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000079'::uuid, '/mock/cars/ev-chery-eq7-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000079'::uuid, '/mock/cars/ev-chery-eq7-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000080'::uuid, '/mock/cars/ev-chery-v23-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000080'::uuid, '/mock/cars/ev-chery-v23-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000080'::uuid, '/mock/cars/ev-chery-v23-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000081'::uuid, '/mock/cars/ev-chery-tiggo8-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000081'::uuid, '/mock/cars/ev-chery-tiggo8-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000081'::uuid, '/mock/cars/ev-chery-tiggo8-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000082'::uuid, '/mock/cars/ev-jaecoo-6-blk-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000082'::uuid, '/mock/cars/ev-jaecoo-6-blk-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000083'::uuid, '/mock/cars/ev-jaecoo-6-grn-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000083'::uuid, '/mock/cars/ev-jaecoo-6-grn-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000083'::uuid, '/mock/cars/ev-jaecoo-6-grn-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000084'::uuid, '/mock/cars/ev-jaecoo-7-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000084'::uuid, '/mock/cars/ev-jaecoo-7-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000084'::uuid, '/mock/cars/ev-jaecoo-7-3.jpg', 2);

commit;
