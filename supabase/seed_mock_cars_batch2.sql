-- ============================================================================
-- 2car: Mockup Data Seed Batch 2 (+30 Cars Balanced Across All 15 Brands)
-- ============================================================================
-- วิธีใช้ใน Supabase SQL Editor:
--   1. ลบโค้ดเก่าในหน้า SQL Editor ออกให้ว่าง (Ctrl+A -> Backspace)
--   2. วางโค้ดไฟล์นี้ทั้งหมด (Ctrl+V)
--   3. คลิกเมาส์ที่ว่าง 1 ครั้งเพื่อไม่ให้มีข้อความถูกคลุมดำ (Highlight)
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
      '11111111-1111-4111-8111-000000000005',
      'authenticated', 'authenticated',
      'mock-dealer-isan@2car.local', '',
      now() - interval '140 days',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"อีสานออโต้เซ็นเตอร์ ขอนแก่น"}'::jsonb,
      now() - interval '140 days', now()
    ),
    (
      v_instance,
      '11111111-1111-4111-8111-000000000006',
      'authenticated', 'authenticated',
      'mock-owner-praew@2car.local', '',
      now() - interval '75 days',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"คุณแพรวพรรณ (เจ้าของขายเอง)"}'::jsonb,
      now() - interval '75 days', now()
    )
  on conflict (id) do nothing;

  insert into public.profiles (id, display_name, phone, line_id, province, role, verified_at, created_at)
  values
    (
      '11111111-1111-4111-8111-000000000005',
      'อีสานออโต้เซ็นเตอร์ ขอนแก่น',
      '085-442-9905', 'isanautocenter', 'ขอนแก่น',
      'dealer', now() - interval '80 days', now() - interval '140 days'
    ),
    (
      '11111111-1111-4111-8111-000000000006',
      'คุณแพรวพรรณ (เจ้าของขายเอง)',
      '082-719-6606', 'praew.usedcar', 'กรุงเทพมหานคร',
      'user', null, now() - interval '75 days'
    )
  on conflict (id) do update set
    display_name = excluded.display_name,
    phone        = excluded.phone,
    line_id      = excluded.line_id,
    province     = excluded.province,
    role         = excluded.role,
    verified_at  = excluded.verified_at;
exception when others then
  raise notice 'Skipping batch 2 auth.users creation (%): falling back to existing profiles.', sqlerrm;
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
  s5 uuid := coalesce(
    (select id from public.profiles where id = '11111111-1111-4111-8111-000000000005'),
    s1
  );
  s6 uuid := coalesce(
    (select id from public.profiles where id = '11111111-1111-4111-8111-000000000006'),
    s1
  );
begin
  if s1 is null then
    raise exception 'ไม่พบผู้ใช้ใน public.profiles กรุณาสมัครสมาชิกบนหน้าเว็บอย่างน้อย 1 บัญชีก่อนรัน Seed';
  end if;

  delete from public.car_images
  where car_id in (
    select ('22222222-2222-4222-8222-' || lpad(gs::text, 12, '0'))::uuid
    from generate_series(25, 54) as gs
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
      ('22222222-2222-4222-8222-000000000025', s6, 'nissan', 'Almera', '1.0 Turbo VL', 2022, 419000, 34000, 'auto', 'gasoline', 'sedan', 'เทา', 'กรุงเทพมหานคร',
       E'ตัวท็อป VL กล้องรอบคัน 360 องศา + เตือนจุดอับสายตา ประหยัดน้ำมัน 23 กม./ลิตร\nเจ้าของขายเอง มือเดียวป้ายแดง เข้าศูนย์ Nissan ครบทุกระยะ', 'active', 384, 2),
      ('22222222-2222-4222-8222-000000000026', s1, 'nissan', 'Kicks', '1.2 e-POWER AUTECH', 2024, 719000, 13500, 'auto', 'hybrid', 'suv', 'เทา', 'กรุงเทพมหานคร',
       E'โฉมไมเนอร์เชนจ์ Gen 2 e-POWER ขับเคลื่อนด้วยมอเตอร์ไฟฟ้า 100% ไม่ต้องชาร์จไฟ\nสีเทาหลังคาดำทูโทน กล้องมองหลังอัจฉริยะ สภาพป้ายแดง วอร์แรนตีศูนย์เหลือยาว', 'active', 512, 6),
      ('22222222-2222-4222-8222-000000000027', s5, 'nissan', 'Terra', '2.3 Twin Turbo VL 4WD', 2021, 899000, 58000, 'auto', 'diesel', 'suv', 'ขาว', 'ขอนแก่น',
       E'PPV 7 ที่นั่ง ขับเคลื่อน 4 ล้อ เครื่อง 2.3 ทวินเทอร์โบ 190 แรงม้า ช่วงล่างนุ่มหนึบ\nจอเพดานสำหรับครอบครัว กล้อง 360 องศา พับเบาะแถวสองด้วยปุ่มกดไฟฟ้า', 'active', 349, 11),
      ('22222222-2222-4222-8222-000000000028', s4, 'nissan', 'Navara', '2.3 Twin Turbo PRO-4X 4WD AT', 2022, 769000, 42000, 'auto', 'diesel', 'pickup', 'ขาว', 'เชียงใหม่',
       E'ตัวท็อปสุดสายลุย PRO-4X แท้โรงงาน ไฟหน้า Quad-LED ซุ้มล้อดำ ยาง All-Terrain\nขับ 4 ล้อ เกียร์ออโต้ 7 สปีด ไม่เคยลุยหนัก โครงสร้างเดิมทั้งคัน', 'active', 428, 16),
      ('22222222-2222-4222-8222-000000000029', s6, 'suzuki', 'Swift', '1.2 GLX', 2021, 389000, 39000, 'auto', 'gasoline', 'hatchback', 'แดง', 'นนทบุรี',
       E'รุ่นท็อป GLX ไฟหน้า LED โปรเจกเตอร์ จอทัชสกรีน Apple CarPlay ถุงลม 6 ใบ\nสีแดง Ablaze Red สดใส ขับคล่องตัวในเมือง ประหยัดน้ำมันมาก', 'active', 562, 22),
      ('22222222-2222-4222-8222-000000000030', s5, 'suzuki', 'XL7', '1.5 GLX Multi-Dynamic Crossover', 2022, 499000, 31000, 'auto', 'gasoline', 'suv', 'ส้ม', 'นครราชสีมา',
       E'รถครอบครัว 7 ที่นั่ง ยกสูงขับสบาย แอร์เย็นฉ่ำทุกที่นั่ง ช่องวางแก้วมีลมเย็น\nมือเดียวป้ายแดง ประวัติศูนย์ Suzuki ครบ ไม่เคยติดแก๊ส', 'active', 377, 28),
      ('22222222-2222-4222-8222-000000000031', s3, 'suzuki', 'Ciaz', '1.2 GLX', 2020, 299000, 62000, 'auto', 'gasoline', 'sedan', 'ขาว', 'ชลบุรี',
       E'อีโคคาร์ซีดานห้องโดยสารกว้างที่สุดในคลาส แอร์หลังเย็นสบาย ประหยัดคุ้มค่า\nผ่อนเบาๆ เหมาะเป็นรถคันแรก เครื่องเกียร์สมบูรณ์พร้อมใช้งาน', 'active', 295, 35),
      ('22222222-2222-4222-8222-000000000032', s2, 'subaru', 'XV', '2.0i-P GT Edition AWD', 2020, 629000, 48000, 'auto', 'gasoline', 'suv', 'ขาว', 'กรุงเทพมหานคร',
       E'ชุดแต่ง GT Edition แท้รอบคัน ล้ออัลลอยดีไซน์พิเศษ กล้องมองภาพ 360 องศา\nเครื่อง Boxer + ขับเคลื่อน 4 ล้อ Symmetrical AWD เกาะถนนมั่นใจทุกโค้ง', 'active', 441, 42),
      ('22222222-2222-4222-8222-000000000033', s4, 'subaru', 'Forester', '2.0i-S EyeSight AWD', 2021, 799000, 44000, 'auto', 'gasoline', 'suv', 'เขียว', 'เชียงใหม่',
       E'รุ่นท็อป EyeSight ระบบช่วยเบรกอัตโนมัติ + Adaptive Cruise Control ฝาท้ายไฟฟ้า\nสีเขียว Jasper Green ยอดนิยม ขับ 4 ล้อ X-MODE ลุยทางชันและฝนตกมั่นใจมาก', 'active', 488, 50),
      ('22222222-2222-4222-8222-000000000034', s1, 'subaru', 'WRX', '2.4 Boxer Turbo EyeSight AWD', 2023, 2190000, 11200, 'auto', 'gasoline', 'sedan', 'ส้ม', 'กรุงเทพมหานคร',
       E'โฉม VB เครื่อง 2.4 เทอร์โบ 275 แรงม้า เกียร์ Subaru Performance Transmission + EyeSight\nสีส้ม Solar Orange Pearl แท้โรงงาน รถศูนย์ไทย ไมล์น้อย สภาพสะสม', 'reserved', 892, 58),
      ('22222222-2222-4222-8222-000000000035', s5, 'chevrolet', 'Captiva', '1.5 Turbo Premier 7 ที่นั่ง', 2020, 399000, 56000, 'auto', 'gasoline', 'suv', 'เทา', 'ขอนแก่น',
       E'โฉมใหม่ รุ่นท็อปสุด Premier 7 ที่นั่ง หลังคา Panoramic Sunroof จอกลางใหญ่ 10.4 นิ้ว\nกล้อง 360 องศา เบาะปรับไฟฟ้า คุ้มค่ามากในงบไม่ถึงสี่แสน', 'active', 415, 66),
      ('22222222-2222-4222-8222-000000000036', s5, 'chevrolet', 'Colorado', '2.5 High Country 4WD AT', 2019, 459000, 79000, 'auto', 'diesel', 'pickup', 'เงิน', 'อุบลราชธานี',
       E'รุ่นท็อป High Country ขับเคลื่อน 4 ล้อ สตาร์ทรถด้วยรีโมทเปิดแอร์รอได้\nเครื่อง 2.5 Duramax แรงบิดดี ช่วงล่างแน่น อะไหล่ดูแลครบพร้อมใช้งาน', 'active', 329, 75),
      ('22222222-2222-4222-8222-000000000037', s3, 'chevrolet', 'Trailblazer', '2.5 VGT LTZ 4WD', 2020, 559000, 68000, 'auto', 'diesel', 'suv', 'ขาว', 'ระยอง',
       E'PPV 7 ที่นั่ง พื้นฐานแกร่ง ขับ 4 ล้อ ระบบเตือนมุมอับสายตา + เตือนการชนด้านหน้า\nภายในเบาะหนังสะอาด แอร์เพดานเย็นทั่วคัน ยางเพิ่งเปลี่ยนใหม่ 4 เส้น', 'active', 367, 83),
      ('22222222-2222-4222-8222-000000000038', s1, 'bmw', 'X1', 'sDrive20i M Sport (U11)', 2023, 1990000, 17800, 'auto', 'gasoline', 'suv', 'น้ำเงิน', 'กรุงเทพมหานคร',
       E'โฉมปัจจุบัน U11 ชุดแต่ง M Sport จอโค้ง BMW Curved Display เครื่องเสียง Harman Kardon\nสีน้ำเงิน Portimao Blue สวยโดดเด่น BSI ศูนย์ BMW Thailand เหลือถึงปี 2028', 'active', 754, 90),
      ('22222222-2222-4222-8222-000000000039', s2, 'bmw', '530e', 'M Sport LCI (G30)', 2021, 1890000, 44000, 'auto', 'hybrid', 'sedan', 'ขาว', 'นนทบุรี',
       E'โฉม LCI ไฟหน้า Laserlight ชุดแต่ง M Sport แท้ ประตูดูด Soft-Close + กล้อง 360 องศา\nปลั๊กอินไฮบริด 292 แรงม้า นุ่มเงียบระดับผู้บริหาร ประวัติศูนย์ครบ (ปรับลดราคาพิเศษ)', 'active', 830, 98),
      ('22222222-2222-4222-8222-000000000040', s2, 'bmw', 'X3', 'xDrive20d M Sport (G01)', 2021, 1750000, 52000, 'auto', 'diesel', 'suv', 'เทา', 'กรุงเทพมหานคร',
       E'เครื่องดีเซลเทอร์โบ ขับ 4 ล้อ xDrive ประหยัดและทนทานมาก หลังคาแก้ว Panoramic\nสีเทา Sophisto Grey ชุดแต่ง M Sport แท้ มือเดียวออกศูนย์ไทย', 'active', 618, 106),
      ('22222222-2222-4222-8222-000000000041', s1, 'mercedes-benz', 'GLC 43', 'AMG 4MATIC (X254)', 2024, 4190000, 8900, 'auto', 'hybrid', 'suv', 'เทา', 'กรุงเทพมหานคร',
       E'โฉมใหม่ล่าสุด X254 เครื่อง 421 แรงม้า Mild-Hybrid ขับ 4 ล้อ + เลี้ยวล้อหลัง\nสีเทา Graphite Grey ภายใน AMG เต็มระบบ วอร์แรนตีศูนย์ Mercedes-Benz Thailand ครบ', 'active', 912, 114),
      ('22222222-2222-4222-8222-000000000042', s1, 'mercedes-benz', 'E 220 d', 'AMG Sport (W213 Facelift)', 2022, 2290000, 39000, 'auto', 'diesel', 'sedan', 'ดำ', 'กรุงเทพมหานคร',
       E'โฉม Facelift เครื่องดีเซล 2.0 ลิตร 194 แรงม้า เกียร์ 9G-TRONIC ประหยัดเกือบ 20 กม./ลิตร\nพวงมาลัย AMG รุ่นใหม่ กล้อง 360 องศา ฝาท้ายเตะเปิด รถศูนย์ไทยมือเดียว', 'active', 705, 124),
      ('22222222-2222-4222-8222-000000000043', s6, 'mercedes-benz', 'GLA 200', 'AMG Dynamic (H247)', 2022, 1590000, 29000, 'auto', 'gasoline', 'suv', 'แดง', 'กรุงเทพมหานคร',
       E'ครอสโอเวอร์หรูคล่องตัว ชุดแต่ง AMG Dynamic ล้อ 19 นิ้ว จอคู่ MBUX + Ambient Light 64 สี\nสีแดง Patagonia Red สวยมาก ผู้หญิงใช้มือเดียว จอดในร่มตลอด', 'active', 649, 134),
      ('22222222-2222-4222-8222-000000000044', s6, 'mazda', '2', '1.3 S Leather Sedan', 2021, 369000, 45000, 'auto', 'gasoline', 'sedan', 'เทา', 'กรุงเทพมหานคร',
       E'สีเทา Machine Gray เบาะหนังผสมหนังกลับ กล้องมองหลัง + Apple CarPlay\nประหยัดน้ำมัน 23 กม./ลิตร ช่วงล่างเกาะถนนดีเยี่ยม เช็กระยะศูนย์ตลอด', 'active', 472, 142),
      ('22222222-2222-4222-8222-000000000045', s2, 'mazda', '3', '2.0 SP Fastback 5 ประตู', 2022, 789000, 32000, 'auto', 'gasoline', 'hatchback', 'แดง', 'นนทบุรี',
       E'ตัวท็อปสุด SP Fastback 5 ประตู สีแดง Soul Red Crystal ซันรูฟ เครื่องเสียง Bose 12 ลำโพง\nระบบความปลอดภัย i-Activsense + กล้อง 360 องศา สภาพสวยกริ๊บ', 'active', 584, 150),
      ('22222222-2222-4222-8222-000000000046', s4, 'mazda', 'CX-5', '2.0 SP', 2022, 859000, 37000, 'auto', 'gasoline', 'suv', 'น้ำเงิน', 'เชียงใหม่',
       E'โฉมไมเนอร์เชนจ์ไฟหน้าใหม่ สีน้ำเงิน Deep Crystal Blue เบาะหนัง Nappa + ซันรูฟ\nเครื่องเบนซิน 2.0 Skyactiv-G ดูแลง่ายไม่จุกจิก เครื่องเสียง Bose รอบคัน', 'active', 433, 158),
      ('22222222-2222-4222-8222-000000000047', s2, 'mg', 'ZS EV', 'X 50.3 kWh Facelift', 2023, 529000, 22000, 'auto', 'ev', 'suv', 'เงิน', 'ปทุมธานี',
       E'โฉมไมเนอร์เชนจ์กระจังหน้าทึบ วิ่งไกล 403 กม./ชาร์จ หลังคาแก้ว Panoramic บานใหญ่\nรองรับ V2L จ่ายไฟให้อุปกรณ์ภายนอก แถม Home Charger ครบชุด', 'active', 459, 166),
      ('22222222-2222-4222-8222-000000000048', s3, 'mg', 'HS', '1.5 Turbo PHEV X', 2022, 589000, 36000, 'auto', 'hybrid', 'suv', 'เงิน', 'ชลบุรี',
       E'ปลั๊กอินไฮบริด 284 แรงม้า วิ่งไฟฟ้าล้วนได้ ~67 กม. หลังคา Panoramic Sunroof + ลำโพง Bose\nเบาะสปอร์ตหนัง Alcantara กล้อง 360 องศา คุ้มค่าออปชันล้นคัน', 'active', 371, 174),
      ('22222222-2222-4222-8222-000000000049', s6, 'gwm', 'ORA Good Cat', '500 Ultra', 2023, 599000, 19000, 'auto', 'ev', 'hatchback', 'ขาว', 'กรุงเทพมหานคร',
       E'รุ่นท็อป 500 Ultra วิ่งไกล 500 กม./ชาร์จ หลังคาซันรูฟ เบาะนวดไฟฟ้า + ระบบช่วยจอดอัตโนมัติ\nสีขาว Hamilton White สภาพน่ารักดูแลอย่างดี ชาร์จไฟบ้านตลอด', 'active', 695, 182),
      ('22222222-2222-4222-8222-000000000050', s4, 'gwm', 'Tank 300', '2.0 HEV Ultra 4WD', 2024, 1390000, 14500, 'auto', 'hybrid', 'suv', 'เทา', 'เชียงใหม่',
       E'ออฟโรดพรีเมียม 2.0 ไฮบริดเทอร์โบ ขับ 4 ล้อ + Diff-Lock หน้า-หลัง + Tank Turn\nเบาะหนัง Nappa นวดไฟฟ้า เครื่องเสียง Infinity ซันรูฟ รถมือเดียวไมล์น้อยมาก', 'active', 874, 190),
      ('22222222-2222-4222-8222-000000000051', s1, 'ford', 'Ranger Raptor', '2.0 Bi-Turbo 4WD 10AT', 2023, 1459000, 24000, 'auto', 'diesel', 'pickup', 'ดำ', 'กรุงเทพมหานคร',
       E'Next-Gen Ranger Raptor โช้คอัพ FOX 2.5 นิ้ว ขับ 4 ล้อ 7 โหมดการขับขี่ เครื่องเสียง B&O\nสีดำดุดัน ยาง BFGoodrich KO2 ดอกเต็ม ไม่เคยลุยออฟโรดหนัก', 'reserved', 965, 198),
      ('22222222-2222-4222-8222-000000000052', s5, 'isuzu', 'D-Max', '3.0 Ddi V-Cross 4x4 M AT', 2023, 899000, 29000, 'auto', 'diesel', 'pickup', 'เทา', 'ขอนแก่น',
       E'ตัวท็อปสุด V-Cross 4x4 M เครื่อง 3.0 เกียร์ออโต้ ระบบช่วยเหลือการขับขี่ ADAS ครบ\nสตาร์ทรถจากรีโมท เบาะปรับไฟฟ้า มือเดียวป้ายแดง ประวัติศูนย์ Isuzu ครบ', 'active', 612, 206),
      ('22222222-2222-4222-8222-000000000053', s4, 'mitsubishi', 'Triton', '2.4 Hyper Power Athlete 4WD AT', 2024, 1089000, 12800, 'auto', 'diesel', 'pickup', 'เทา', 'สงขลา',
       E'All-New Triton ตัวท็อปสุด Athlete ขับ 4 ล้อ Super Select 4WD II เครื่อง 204 แรงม้า\nพวงมาลัยไฟฟ้า EPS ขับเบาคล่องตัว กล้อง 360 องศา สภาพเทียบเท่าป้ายแดง', 'active', 548, 214),
      ('22222222-2222-4222-8222-000000000054', s2, 'byd', 'M6', 'Extended 7-Seater 71.8 kWh', 2024, 829000, 8500, 'auto', 'ev', 'van', 'ขาว', 'นนทบุรี',
       E'รถครอบครัวไฟฟ้า 100% 7 ที่นั่ง รุ่นท็อป Extended วิ่งไกล 530 กม./ชาร์จ หลังคา Panoramic\nเบาะคู่หน้าระบายอากาศ ฝาท้ายไฟฟ้า ไมล์เพียง 8,xxx กม. ประกันชั้น 1 เหลือยาว', 'active', 738, 222)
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

update public.cars set price = 1790000 where id = '22222222-2222-4222-8222-000000000039';
update public.cars set price = 2190000 where id = '22222222-2222-4222-8222-000000000042';
update public.cars set price = 749000  where id = '22222222-2222-4222-8222-000000000045';
update public.cars set price = 559000  where id = '22222222-2222-4222-8222-000000000049';
update public.cars set price = 799000  where id = '22222222-2222-4222-8222-000000000054';

insert into public.car_images (car_id, storage_path, sort_order) values
  ('22222222-2222-4222-8222-000000000025'::uuid, '/mock/cars/nissan-almera-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000025'::uuid, '/mock/cars/nissan-almera-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000025'::uuid, '/mock/cars/nissan-almera-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000026'::uuid, '/mock/cars/nissan-kicks-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000026'::uuid, '/mock/cars/nissan-kicks-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000026'::uuid, '/mock/cars/nissan-kicks-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000027'::uuid, '/mock/cars/nissan-terra-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000027'::uuid, '/mock/cars/nissan-terra-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000027'::uuid, '/mock/cars/nissan-terra-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000028'::uuid, '/mock/cars/nissan-navara-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000028'::uuid, '/mock/cars/nissan-navara-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000028'::uuid, '/mock/cars/nissan-navara-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000029'::uuid, '/mock/cars/suzuki-swift-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000029'::uuid, '/mock/cars/suzuki-swift-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000029'::uuid, '/mock/cars/suzuki-swift-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000030'::uuid, '/mock/cars/suzuki-xl7-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000030'::uuid, '/mock/cars/suzuki-xl7-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000030'::uuid, '/mock/cars/suzuki-xl7-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000031'::uuid, '/mock/cars/suzuki-ciaz-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000031'::uuid, '/mock/cars/suzuki-ciaz-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000031'::uuid, '/mock/cars/suzuki-ciaz-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000032'::uuid, '/mock/cars/subaru-xv-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000032'::uuid, '/mock/cars/subaru-xv-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000032'::uuid, '/mock/cars/subaru-xv-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000033'::uuid, '/mock/cars/subaru-forester-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000033'::uuid, '/mock/cars/subaru-forester-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000033'::uuid, '/mock/cars/subaru-forester-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000034'::uuid, '/mock/cars/subaru-wrx-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000034'::uuid, '/mock/cars/subaru-wrx-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000034'::uuid, '/mock/cars/subaru-wrx-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000035'::uuid, '/mock/cars/chevrolet-captiva-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000035'::uuid, '/mock/cars/chevrolet-captiva-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000035'::uuid, '/mock/cars/chevrolet-captiva-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000036'::uuid, '/mock/cars/chevrolet-colorado-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000036'::uuid, '/mock/cars/chevrolet-colorado-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000036'::uuid, '/mock/cars/chevrolet-colorado-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000037'::uuid, '/mock/cars/chevrolet-trailblazer-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000037'::uuid, '/mock/cars/chevrolet-trailblazer-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000038'::uuid, '/mock/cars/bmw-x1-3.jpg', 0),
  ('22222222-2222-4222-8222-000000000038'::uuid, '/mock/cars/bmw-x1-1.jpg', 1),
  ('22222222-2222-4222-8222-000000000038'::uuid, '/mock/cars/bmw-x1-2.jpg', 2),
  ('22222222-2222-4222-8222-000000000039'::uuid, '/mock/cars/bmw-530e-2.jpg', 0),
  ('22222222-2222-4222-8222-000000000039'::uuid, '/mock/cars/bmw-530e-1.jpg', 1),
  ('22222222-2222-4222-8222-000000000039'::uuid, '/mock/cars/bmw-530e-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000040'::uuid, '/mock/cars/bmw-x3-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000040'::uuid, '/mock/cars/bmw-x3-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000040'::uuid, '/mock/cars/bmw-x3-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000041'::uuid, '/mock/cars/mercedes-glc-2.jpg', 0),
  ('22222222-2222-4222-8222-000000000041'::uuid, '/mock/cars/mercedes-glc-1.jpg', 1),
  ('22222222-2222-4222-8222-000000000042'::uuid, '/mock/cars/mercedes-e300e-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000042'::uuid, '/mock/cars/mercedes-e300e-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000042'::uuid, '/mock/cars/mercedes-e300e-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000043'::uuid, '/mock/cars/mercedes-gla-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000043'::uuid, '/mock/cars/mercedes-gla-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000043'::uuid, '/mock/cars/mercedes-gla-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000044'::uuid, '/mock/cars/mazda-2-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000044'::uuid, '/mock/cars/mazda-2-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000044'::uuid, '/mock/cars/mazda-2-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000045'::uuid, '/mock/cars/mazda-3-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000045'::uuid, '/mock/cars/mazda-3-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000045'::uuid, '/mock/cars/mazda-3-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000046'::uuid, '/mock/cars/mazda-cx5-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000046'::uuid, '/mock/cars/mazda-cx5-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000046'::uuid, '/mock/cars/mazda-cx5-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000047'::uuid, '/mock/cars/mg-zsev-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000047'::uuid, '/mock/cars/mg-zsev-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000047'::uuid, '/mock/cars/mg-zsev-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000048'::uuid, '/mock/cars/mg-hsphev-2.jpg', 0),
  ('22222222-2222-4222-8222-000000000048'::uuid, '/mock/cars/mg-hsphev-1.jpg', 1),
  ('22222222-2222-4222-8222-000000000049'::uuid, '/mock/cars/gwm-oragoodcat-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000049'::uuid, '/mock/cars/gwm-oragoodcat-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000049'::uuid, '/mock/cars/gwm-oragoodcat-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000050'::uuid, '/mock/cars/gwm-tank300-2.jpg', 0),
  ('22222222-2222-4222-8222-000000000050'::uuid, '/mock/cars/gwm-tank300-1.jpg', 1),
  ('22222222-2222-4222-8222-000000000050'::uuid, '/mock/cars/gwm-tank300-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000051'::uuid, '/mock/cars/ford-raptor-2.jpg', 0),
  ('22222222-2222-4222-8222-000000000051'::uuid, '/mock/cars/ford-raptor-1.jpg', 1),
  ('22222222-2222-4222-8222-000000000051'::uuid, '/mock/cars/ford-raptor-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000052'::uuid, '/mock/cars/isuzu-vcross-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000052'::uuid, '/mock/cars/isuzu-vcross-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000052'::uuid, '/mock/cars/isuzu-vcross-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000053'::uuid, '/mock/cars/mitsubishi-triton-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000053'::uuid, '/mock/cars/mitsubishi-triton-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000053'::uuid, '/mock/cars/mitsubishi-triton-3.jpg', 2),
  ('22222222-2222-4222-8222-000000000054'::uuid, '/mock/cars/byd-m6-1.jpg', 0),
  ('22222222-2222-4222-8222-000000000054'::uuid, '/mock/cars/byd-m6-2.jpg', 1),
  ('22222222-2222-4222-8222-000000000054'::uuid, '/mock/cars/byd-m6-3.jpg', 2);

commit;
