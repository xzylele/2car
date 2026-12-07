-- ============================================================================
-- 2car: Mockup Data Seed (24 Popular Thai-Market Used Cars + 65 Real Photos)
-- ============================================================================
-- วิธีใช้ใน Supabase SQL Editor:
--   1. กด Ctrl+A แล้วลบโค้ดเก่าในหน้า SQL Editor ออกให้ว่าง
--   2. วางโค้ดไฟล์นี้ทั้งหมด (Ctrl+V)
--   3. คลิกที่ว่าง 1 ครั้งเพื่อไม่ให้มีข้อความถูกคลุมดำ (Highlight) อยู่
--   4. กดปุ่ม Run (ปุ่มสีเขียวต้องเขียนว่า "Run" ไม่ใช่ "Run selected")
-- ============================================================================

begin;

insert into public.brands (name, slug) values
  ('Toyota', 'toyota'),
  ('Honda', 'honda'),
  ('Isuzu', 'isuzu'),
  ('Mazda', 'mazda'),
  ('Nissan', 'nissan'),
  ('Mitsubishi', 'mitsubishi'),
  ('Ford', 'ford'),
  ('Suzuki', 'suzuki'),
  ('MG', 'mg'),
  ('BYD', 'byd'),
  ('GWM', 'gwm'),
  ('Mercedes-Benz', 'mercedes-benz'),
  ('BMW', 'bmw'),
  ('Chevrolet', 'chevrolet'),
  ('Subaru', 'subaru')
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
    (
      v_instance,
      '11111111-1111-4111-8111-000000000001',
      'authenticated', 'authenticated',
      'mock-dealer-siam@2car.local', '',
      now() - interval '180 days',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"สยามออโต้คาร์ ศรีนครินทร์"}'::jsonb,
      now() - interval '180 days', now()
    ),
    (
      v_instance,
      '11111111-1111-4111-8111-000000000002',
      'authenticated', 'authenticated',
      'mock-dealer-pk@2car.local', '',
      now() - interval '150 days',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"พีเค พรีเมียมยูสคาร์ ราชพฤกษ์"}'::jsonb,
      now() - interval '150 days', now()
    ),
    (
      v_instance,
      '11111111-1111-4111-8111-000000000003',
      'authenticated', 'authenticated',
      'mock-owner-tanapat@2car.local', '',
      now() - interval '95 days',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"คุณธนภัทร (เจ้าของขายเอง)"}'::jsonb,
      now() - interval '95 days', now()
    ),
    (
      v_instance,
      '11111111-1111-4111-8111-000000000004',
      'authenticated', 'authenticated',
      'mock-dealer-lanna@2car.local', '',
      now() - interval '120 days',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"ล้านนา ออโต้แกลเลอรี"}'::jsonb,
      now() - interval '120 days', now()
    )
  on conflict (id) do nothing;

  insert into public.profiles (id, display_name, phone, line_id, province, role, verified_at, created_at)
  values
    (
      '11111111-1111-4111-8111-000000000001',
      'สยามออโต้คาร์ ศรีนครินทร์',
      '081-234-5601', 'siamautocar', 'กรุงเทพมหานคร',
      'dealer', now() - interval '120 days', now() - interval '180 days'
    ),
    (
      '11111111-1111-4111-8111-000000000002',
      'พีเค พรีเมียมยูสคาร์ ราชพฤกษ์',
      '089-888-7702', 'pkpremiumcar', 'นนทบุรี',
      'dealer', now() - interval '90 days', now() - interval '150 days'
    ),
    (
      '11111111-1111-4111-8111-000000000003',
      'คุณธนภัทร (เจ้าของขายเอง)',
      '086-512-3303', 'tanapat.car', 'ชลบุรี',
      'user', null, now() - interval '95 days'
    ),
    (
      '11111111-1111-4111-8111-000000000004',
      'ล้านนา ออโต้แกลเลอรี',
      '084-909-1104', 'lannaauto', 'เชียงใหม่',
      'dealer', now() - interval '60 days', now() - interval '120 days'
    )
  on conflict (id) do update set
    display_name = excluded.display_name,
    phone        = excluded.phone,
    line_id      = excluded.line_id,
    province     = excluded.province,
    role         = excluded.role,
    verified_at  = excluded.verified_at;
exception when others then
  raise notice 'Skipping demo auth.users creation (%): falling back to existing profiles.', sqlerrm;
end $$;

do $$
declare
  s1 uuid := coalesce(
    (select id from public.profiles where id = '11111111-1111-4111-8111-000000000001'),
    (select id from public.profiles order by created_at asc limit 1)
  );
  s2 uuid := coalesce(
    (select id from public.profiles where id = '11111111-1111-4111-8111-000000000002'),
    s1
  );
  s3 uuid := coalesce(
    (select id from public.profiles where id = '11111111-1111-4111-8111-000000000003'),
    s1
  );
  s4 uuid := coalesce(
    (select id from public.profiles where id = '11111111-1111-4111-8111-000000000004'),
    s1
  );
begin
  if s1 is null then
    raise exception 'ไม่พบผู้ใช้ใน public.profiles กรุณาสมัครสมาชิกบนหน้าเว็บอย่างน้อย 1 บัญชีก่อนรัน Seed';
  end if;

  delete from public.car_images
  where car_id::text like '22222222-2222-4222-8222-0000000000%';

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
      ('22222222-2222-4222-8222-000000000001', s1, 'honda', 'Civic', '1.5 Turbo RS (FE)', 2022, 879000, 31500, 'auto', 'gasoline', 'sedan', 'แดง', 'กรุงเทพมหานคร',
       E'รถมือเดียวป้ายแดง ชุดแต่ง RS แท้จากโรงงาน ระบบ Honda SENSING ครบ\nเข้าศูนย์เช็กระยะตลอด บุ๊กเซอร์วิส+กุญแจสำรองครบ 2 ดอก ยาง Michelin Pilot Sport 4 เพิ่งเปลี่ยน', 'active', 642, 3),
      ('22222222-2222-4222-8222-000000000002', s3, 'honda', 'City Hatchback', '1.5 e:HEV RS', 2022, 579000, 36000, 'auto', 'hybrid', 'hatchback', 'น้ำเงิน', 'ชลบุรี',
       E'เจ้าของขายเอง รุ่นท็อปไฮบริด RS สีน้ำเงิน Brilliant Sporty Blue ประหยัดน้ำมันมาก 25+ กม./ลิตร\nเบาะอัลตร้าซีทพับได้หลายรูปแบบ รับประกันแบตเตอรี่ไฮบริดศูนย์ 10 ปี', 'active', 418, 8),
      ('22222222-2222-4222-8222-000000000003', s2, 'honda', 'HR-V', '1.5 e:HEV RS', 2023, 959000, 21000, 'auto', 'hybrid', 'suv', 'ขาว', 'นนทบุรี',
       E'รุ่นท็อปสุด หลังคากระจก Panoramic Glass Roof ฝาท้ายไฟฟ้าเตะเปิด\nสีขาวมุก Platinum White Pearl สภาพป้ายแดง ไม่มีชนหนัก ไม่จมน้ำ ตรวจสภาพ 150 จุดแล้ว', 'active', 531, 14),
      ('22222222-2222-4222-8222-000000000004', s1, 'honda', 'CR-V', '2.0 e:HEV RS 4WD', 2024, 1459000, 14200, 'auto', 'hybrid', 'suv', 'น้ำเงิน', 'กรุงเทพมหานคร',
       E'โฉมปัจจุบัน G6 ตัวท็อปสุด ขับเคลื่อน 4 ล้อ เครื่องเสียง Bose 12 ตำแหน่ง + กล้อง 360 องศา\nไมล์แท้ 14,xxx กม. วอร์แรนตีศูนย์ Honda เหลือยาว ใช้ต่อสบายใจ', 'active', 789, 20),
      ('22222222-2222-4222-8222-000000000005', s2, 'toyota', 'Yaris Ativ', '1.2 Premium Luxury', 2023, 569000, 19500, 'auto', 'gasoline', 'sedan', 'ขาว', 'นนทบุรี',
       E'โฉมใหม่ ตัวท็อปสุด เบาะหนังแดง กล้องรอบคัน 360 องศา ลำโพง Pioneer ไฟ Ambient Light 64 สี\nรถมือเดียว ประวัติศูนย์ Toyota ครบทุกหมื่นโล', 'active', 612, 26),
      ('22222222-2222-4222-8222-000000000006', s1, 'toyota', 'Yaris Cross', '1.5 HEV Premium Luxury', 2024, 799000, 11800, 'auto', 'hybrid', 'suv', 'ขาว', 'กรุงเทพมหานคร',
       E'สีขาวมุกหลังคาดำ 2-Tone รุ่นท็อปสุด หลังคา Panoramic + ฝาท้ายไฟฟ้า + กล้องบันทึกหน้ารถแท้ศูนย์\nประหยัดน้ำมันสุดๆ สภาพเหมือนรถใหม่แกะกล่อง', 'active', 845, 32),
      ('22222222-2222-4222-8222-000000000007', s2, 'toyota', 'Camry', '2.5 HEV Premium Luxury', 2021, 1089000, 58000, 'auto', 'hybrid', 'sedan', 'ขาว', 'ปทุมธานี',
       E'รถผู้บริหารใช้งาน มือเดียว เบาะหลังปรับเอนไฟฟ้าพร้อมแผงควบคุมดิจิทัล เครื่องเสียง JBL\nซันรูฟ ระบบ Toyota Safety Sense ครบ ยางใหม่ปี 2026', 'active', 374, 40),
      ('22222222-2222-4222-8222-000000000008', s1, 'toyota', 'Fortuner', '2.8 Legender 4WD', 2022, 1349000, 49000, 'auto', 'diesel', 'suv', 'ขาว', 'กรุงเทพมหานคร',
       E'ตัวท็อป 2.8 ขับ 4 สีขาวมุกหลังคาดำ ล้อ 20 นิ้ว กล้อง 360 องศา ช่วงล่างนุ่มหนึบ\nรถสวยเดิมทุกชิ้น น็อตไม่ขยับ มีใบรับรองตรวจโครงสร้างครบ', 'reserved', 920, 48),
      ('22222222-2222-4222-8222-000000000009', s4, 'toyota', 'Hilux Revo', '2.8 Rocco 4WD Double Cab AT', 2021, 879000, 64000, 'auto', 'diesel', 'pickup', 'ขาว', 'ขอนแก่น',
       E'กระบะ 4 ประตู ตัวท็อปชุดแต่ง Rocco แท้โรงงาน สปอร์ตบาร์ + พื้นปูกระบะครบ\nขับเคลื่อน 4 ล้อ เกียร์ออโต้ ใช้งานครอบครัว ไม่เคยบรรทุกหนัก', 'active', 506, 56),
      ('22222222-2222-4222-8222-000000000010', s4, 'toyota', 'Commuter', '2.8 D4D AT โฉมหน้ายาว', 2020, 969000, 118000, 'auto', 'diesel', 'van', 'ขาว', 'เชียงใหม่',
       E'โฉมหน้ายาว เกียร์ออโต้ ขับง่ายปลอดภัย เบาะ VIP นั่งสบาย แอร์เย็นฉ่ำทั้งคัน\nเครื่อง 2.8 GD แรงและประหยัด เช็กระยะตามกำหนดตลอด พร้อมวิ่งงานหรือใช้ในครอบครัว', 'active', 312, 65),
      ('22222222-2222-4222-8222-000000000011', s4, 'isuzu', 'D-Max', '1.9 Ddi X-Series Hi-Lander 4-Door', 2021, 619000, 54000, 'manual', 'diesel', 'pickup', 'ดำ', 'เชียงใหม่',
       E'รุ่นพิเศษ X-Series แท้จากศูนย์ ชุดสเกิร์ตรอบคัน ภายในดำ-แดงสุดสปอร์ต\nเครื่อง 1.9 Blue Power ประหยัดน้ำมัน ภาษีถูก ช่วงล่างแน่นไม่มีสนิม', 'active', 588, 74),
      ('22222222-2222-4222-8222-000000000012', s1, 'isuzu', 'MU-X', '3.0 Ddi Ultimate AT', 2022, 1079000, 43000, 'auto', 'diesel', 'suv', 'ดำ', 'นครราชสีมา',
       E'เครื่อง 3.0 แรงบิดดีเยี่ยม รุ่นท็อป Ultimate ระบบช่วยเหลือการขับขี่ ADAS + ฝาท้ายไฟฟ้า\nเบาะหนังสีน้ำตาล Coolmax นั่งสบาย 7 ที่นั่ง ประวัติศูนย์ครบ', 'active', 447, 84),
      ('22222222-2222-4222-8222-000000000013', s3, 'byd', 'Atto 3', 'Extended Range 60.48 kWh', 2023, 689000, 24500, 'auto', 'ev', 'suv', 'เงิน', 'สมุทรปราการ',
       E'รุ่นท็อป วิ่งไกล 480 กม./ชาร์จ (NEDC) สุขภาพแบตเตอรี่ SOH 98% เช็กศูนย์ Rêver ตลอด\nแถม Home Charger + สายชาร์จพกพา V2L ฟิล์มเซรามิกรอบคัน ประกันชั้น 1 เหลือ', 'active', 815, 92),
      ('22222222-2222-4222-8222-000000000014', s2, 'byd', 'Dolphin', 'Extended Range 60.48 kWh', 2024, 559000, 12500, 'auto', 'ev', 'hatchback', 'ขาว', 'กรุงเทพมหานคร',
       E'รุ่น Extended Range มอเตอร์ 204 แรงม้า หลังคากระจก Panoramic ช่วงล่าง Multi-link นุ่มหนึบ\nวิ่งน้อยมาก 12,xxx กม. ชาร์จบ้านตลอด ไม่เคยเฉี่ยวชน', 'active', 673, 102),
      ('22222222-2222-4222-8222-000000000015', s1, 'byd', 'Seal', 'AWD Performance 530 HP', 2024, 1190000, 9800, 'auto', 'ev', 'sedan', 'ฟ้า', 'กรุงเทพมหานคร',
       E'ตัวท็อปสุด มอเตอร์คู่ ขับ 4 ล้อ 530 แรงม้า 0-100 ใน 3.8 วินาที จอหมุน 15.6 นิ้ว + HUD\nเคลือบแก้วเซรามิกแล้ว สภาพใหม่กริ๊บ ไมล์ไม่ถึงหมื่นโล', 'active', 1024, 110),
      ('22222222-2222-4222-8222-000000000016', s4, 'ford', 'Ranger', '2.0 Bi-Turbo Wildtrak 4x4 10AT', 2023, 989000, 34000, 'auto', 'diesel', 'pickup', 'เทา', 'สุราษฎร์ธานี',
       E'Next-Gen Ranger Wildtrak ขับ 4 เกียร์ออโต้ 10 สปีด จอกลางแนวตั้ง 12 นิ้ว กล้อง 360 องศา\nสีเทา Meteor Grey ยอดนิยม ติดโรลเลอร์ชัตเตอร์ไฟฟ้าเรียบร้อย', 'active', 540, 120),
      ('22222222-2222-4222-8222-000000000017', s2, 'ford', 'Everest', '2.0 Bi-Turbo Titanium+ 4x4', 2023, 1490000, 27500, 'auto', 'diesel', 'suv', 'น้ำเงิน', 'กรุงเทพมหานคร',
       E'Next-Gen Everest ตัวท็อป 4x4 หลังคา Panoramic Moonroof เบาะแถว 3 พับไฟฟ้า ไฟหน้า Matrix LED\nรถมือเดียว ประวัติศูนย์ Ford ครบ สมรรถนะเยี่ยมพร้อมเดินทางไกล', 'reserved', 762, 132),
      ('22222222-2222-4222-8222-000000000018', s3, 'mazda', 'CX-30', '2.0 SP', 2021, 659000, 46000, 'auto', 'gasoline', 'suv', 'แดง', 'ชลบุรี',
       E'รุ่นท็อปสุด 2.0 SP สีแดง Soul Red Crystal ซันรูฟ เครื่องเสียง Bose 12 ตำแหน่ง กล้อง 360 องศา\nภายในพรีเมียมมาก เจ้าของดูแลดี จอดในร่มตลอด', 'active', 395, 144),
      ('22222222-2222-4222-8222-000000000019', s3, 'mitsubishi', 'Xpander', 'Cross 1.5 AT', 2023, 669000, 26000, 'auto', 'gasoline', 'suv', 'เงิน', 'ระยอง',
       E'รถครอบครัว 7 ที่นั่ง ยกสูงขับลุยน้ำรอระบายได้สบาย พวงมาลัยโฉมใหม่ + เบรกมือไฟฟ้า Auto Hold\nภายในสะอาดกว้างขวาง แอร์เพดานเย็นทั่วถึงทุกแถว', 'active', 338, 156),
      ('22222222-2222-4222-8222-000000000020', s4, 'mitsubishi', 'Pajero Sport', '2.4 GT-Premium 2WD', 2021, 889000, 61000, 'auto', 'diesel', 'suv', 'ขาว', 'อุดรธานี',
       E'รุ่น GT-Premium จอมาตรวัดดิจิทัล + จอเพดานสำหรับผู้โดยสารตอนหลัง ฝาท้ายไฟฟ้า กล้องรอบคัน\nเครื่อง 2.4 MIVEC Clean Diesel ทนทาน ประหยัด ดูแลรักษาง่าย', 'active', 410, 168),
      ('22222222-2222-4222-8222-000000000021', s2, 'mg', 'MG4', 'Electric X 51 kWh RWD', 2023, 539000, 18200, 'auto', 'ev', 'hatchback', 'ขาว', 'นนทบุรี',
       E'รถไฟฟ้าขับเคลื่อนล้อหลัง ขับสนุกบาลานซ์ 50:50 รุ่นท็อป X มีกล้อง 360 องศา + ระบบช่วยขับขี่ครบ\nแบตเตอรี่สภาพดีเยี่ยม พร้อม Wallbox และประกันแบตเตอรี่ศูนย์', 'active', 492, 180),
      ('22222222-2222-4222-8222-000000000022', s1, 'gwm', 'Haval H6', '1.5 HEV Ultra', 2022, 759000, 38000, 'auto', 'hybrid', 'suv', 'ขาว', 'กรุงเทพมหานคร',
       E'รุ่นท็อป Ultra หลังคา Panoramic Sunroof ระบบถอยจอดอัตโนมัติ + หน้าจอ HUD\nห้องโดยสารกว้างมาก นั่งสบายทั้งครอบครัว เช็กระยะศูนย์ GWM ครบทุกระยะ', 'active', 466, 192),
      ('22222222-2222-4222-8222-000000000023', s1, 'bmw', '330e', 'M Sport (G20)', 2022, 1690000, 35000, 'auto', 'hybrid', 'sedan', 'ดำ', 'กรุงเทพมหานคร',
       E'สีดำ Black Sapphire ชุดแต่ง M Sport แท้ ล้อ M 19 นิ้ว คาลิปเปอร์เบรกสีน้ำเงิน M Sport + ซันรูฟ\n292 แรงม้า XtraBoost แรงและประหยัด BSI ศูนย์ยังเหลือ ประวัติศูนย์ BMW 100%', 'active', 1180, 204),
      ('22222222-2222-4222-8222-000000000024', s2, 'mercedes-benz', 'C 43', 'AMG 4MATIC Premium (W206)', 2023, 2990000, 16500, 'auto', 'hybrid', 'sedan', 'เงิน', 'ภูเก็ต',
       E'โฉม W206 เครื่อง 2.0 Turbo Mild-Hybrid 408 แรงม้า ขับ 4 ล้อ 4MATIC + เลี้ยวล้อหลัง\nหลังคาแก้ว Panoramic เครื่องเสียง Burmester 3D รถศูนย์ไทย มือเดียว สภาพสะสม', 'active', 945, 216)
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

update public.cars set price = 839000  where id = '22222222-2222-4222-8222-000000000001';
update public.cars set price = 1129000 where id = '22222222-2222-4222-8222-000000000015';
update public.cars set price = 719000  where id = '22222222-2222-4222-8222-000000000022';
update public.cars set price = 1590000 where id = '22222222-2222-4222-8222-000000000023';

insert into public.car_images (car_id, storage_path, sort_order) values
  ('22222222-2222-4222-8222-000000000001'::uuid, '/mock/cars/honda-civic-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000001'::uuid, '/mock/cars/honda-civic-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000001'::uuid, '/mock/cars/honda-civic-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000002'::uuid, '/mock/cars/honda-city-hb-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000002'::uuid, '/mock/cars/honda-city-hb-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000002'::uuid, '/mock/cars/honda-city-hb-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000003'::uuid, '/mock/cars/honda-hrv-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000003'::uuid, '/mock/cars/honda-hrv-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000003'::uuid, '/mock/cars/honda-hrv-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000004'::uuid, '/mock/cars/honda-crv-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000004'::uuid, '/mock/cars/honda-crv-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000004'::uuid, '/mock/cars/honda-crv-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000005'::uuid, '/mock/cars/toyota-yaris-ativ-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000005'::uuid, '/mock/cars/toyota-yaris-ativ-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000006'::uuid, '/mock/cars/toyota-yaris-cross-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000006'::uuid, '/mock/cars/toyota-yaris-cross-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000006'::uuid, '/mock/cars/toyota-yaris-cross-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000007'::uuid, '/mock/cars/toyota-camry-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000007'::uuid, '/mock/cars/toyota-camry-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000007'::uuid, '/mock/cars/toyota-camry-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000008'::uuid, '/mock/cars/toyota-fortuner-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000008'::uuid, '/mock/cars/toyota-fortuner-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000008'::uuid, '/mock/cars/toyota-fortuner-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000009'::uuid, '/mock/cars/toyota-hilux-revo-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000009'::uuid, '/mock/cars/toyota-hilux-revo-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000010'::uuid, '/mock/cars/toyota-commuter-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000010'::uuid, '/mock/cars/toyota-commuter-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000011'::uuid, '/mock/cars/isuzu-dmax-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000011'::uuid, '/mock/cars/isuzu-dmax-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000012'::uuid, '/mock/cars/isuzu-mux-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000012'::uuid, '/mock/cars/isuzu-mux-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000013'::uuid, '/mock/cars/byd-atto3-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000013'::uuid, '/mock/cars/byd-atto3-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000013'::uuid, '/mock/cars/byd-atto3-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000014'::uuid, '/mock/cars/byd-dolphin-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000014'::uuid, '/mock/cars/byd-dolphin-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000015'::uuid, '/mock/cars/byd-seal-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000015'::uuid, '/mock/cars/byd-seal-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000015'::uuid, '/mock/cars/byd-seal-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000016'::uuid, '/mock/cars/ford-ranger-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000016'::uuid, '/mock/cars/ford-ranger-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000016'::uuid, '/mock/cars/ford-ranger-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000017'::uuid, '/mock/cars/ford-everest-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000017'::uuid, '/mock/cars/ford-everest-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000017'::uuid, '/mock/cars/ford-everest-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000018'::uuid, '/mock/cars/mazda-cx30-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000018'::uuid, '/mock/cars/mazda-cx30-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000018'::uuid, '/mock/cars/mazda-cx30-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000019'::uuid, '/mock/cars/mitsubishi-xpander-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000019'::uuid, '/mock/cars/mitsubishi-xpander-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000019'::uuid, '/mock/cars/mitsubishi-xpander-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000020'::uuid, '/mock/cars/mitsubishi-pajero-sport-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000020'::uuid, '/mock/cars/mitsubishi-pajero-sport-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000021'::uuid, '/mock/cars/mg-mg4-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000021'::uuid, '/mock/cars/mg-mg4-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000021'::uuid, '/mock/cars/mg-mg4-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000022'::uuid, '/mock/cars/gwm-haval-h6-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000022'::uuid, '/mock/cars/gwm-haval-h6-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000022'::uuid, '/mock/cars/gwm-haval-h6-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000023'::uuid, '/mock/cars/bmw-330e-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000023'::uuid, '/mock/cars/bmw-330e-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000023'::uuid, '/mock/cars/bmw-330e-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000024'::uuid, '/mock/cars/mercedes-c43-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000024'::uuid, '/mock/cars/mercedes-c43-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000024'::uuid, '/mock/cars/mercedes-c43-3.jpg', 2);

commit;
