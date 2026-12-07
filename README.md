# 2car — เว็บซื้อขายรถมือสอง

Next.js 16 (App Router, Cache Components) + Tailwind CSS 4 + Supabase (Postgres, Auth, Storage)

## เริ่มต้นใช้งาน

1. ติดตั้งแพ็กเกจ

   ```bash
   npm install
   ```

2. สร้างโปรเจกต์ที่ [supabase.com](https://supabase.com) แล้วเปิด **SQL Editor** รันไฟล์
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)
   (สร้างตาราง, RLS, bucket `car-images` และรายชื่อยี่ห้อ)
   แล้วรันต่อด้วย [`supabase/migrations/0002_moderation.sql`](supabase/migrations/0002_moderation.sql)
   (ระบบแจ้งรายงาน, ซ่อนประกาศ, ระงับผู้ใช้) และตั้งตัวเองเป็นแอดมินด้วยคำสั่งท้ายไฟล์นั้น
   และ [`0003_avatars.sql`](supabase/migrations/0003_avatars.sql) (รูปโปรไฟล์) กับ [`0004_storage_select.sql`](supabase/migrations/0004_storage_select.sql) (ให้ลบไฟล์รูปได้จริง)
   และ [`0005_saved_searches.sql`](supabase/migrations/0005_saved_searches.sql) (บันทึกการค้นหา + ติดตามราคาลด)
   และ [`0006_seller_stats.sql`](supabase/migrations/0006_seller_stats.sql) (สถิติผู้ขาย + ดันประกาศ)
   และ [`0007_seller_trust.sql`](supabase/migrations/0007_seller_trust.sql) (ป้ายผู้ขายแนะนำ + ข้อมูลความน่าเชื่อถือ)
   และ [`0008_chat.sql`](supabase/migrations/0008_chat.sql) (แชทในเว็บ)
   และ [`0009_chat_reports_push.sql`](supabase/migrations/0009_chat_reports_push.sql) (รายงานแชท, สถิติการตอบแชท, ที่เก็บ Web Push)
   และ [`0010_car_alerts.sql`](supabase/migrations/0010_car_alerts.sql) (แจ้งเตือนรถใหม่ตรงการค้นหา + รถที่ชอบลดราคา)
   และ [`0011_offers_appointments.sql`](supabase/migrations/0011_offers_appointments.sql) (เสนอราคา + นัดดูรถในแชท, เตือนก่อนนัดด้วย pg_cron)

3. คัดลอก `.env.example` เป็น `.env.local` แล้วใส่ค่า

   | ตัวแปร | ที่มา |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project Settings › Data API |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings › API Keys (`sb_publishable_…`) |
   | `NEXT_PUBLIC_SITE_URL` | URL จริงของเว็บ (ใช้ใน sitemap / SEO) |
   | `NEXT_PUBLIC_AUTH_GOOGLE` | `true` เมื่อเปิด Google provider ใน Supabase แล้ว |
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | คีย์สาธารณะของ Web Push (ไม่ใส่ก็ได้: จะเตือนแค่ตอนเปิดเว็บค้างไว้) |

   ห้ามใส่ secret key (`sb_secret_…`) ในตัวแปร `NEXT_PUBLIC_`

4. ใน Supabase › Authentication › URL Configuration เพิ่ม Redirect URL
   `http://localhost:3000/**` (และโดเมนจริงตอน deploy)

5. รัน

   ```bash
   npm run dev
   ```

## แจ้งเตือนแชท, รถใหม่ และราคาลด (Web Push)

ระหว่างเปิดเว็บอยู่ ระบบเตือนข้อความใหม่ได้เลย (ตัวเลขบนแท็บ, กล่องแจ้งเตือน, เด้งเตือนตอนสลับไปแท็บอื่น)
ถ้าต้องการให้เด้งเตือนแม้ปิดเว็บไปแล้ว ต้องตั้งค่า Web Push ครั้งเดียว:

1. สร้างคู่คีย์ VAPID (เช่น `npx web-push generate-vapid-keys`)
   ใส่คีย์สาธารณะใน `.env.local` เป็น `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
2. Supabase › Edge Functions › Deploy a new function 2 ตัว และ **ปิด** "Verify JWT" ทั้งคู่ (ฟังก์ชันตรวจ `x-webhook-secret` เอง)
   - `push-new-message` วางโค้ดจาก [`supabase/functions/push-new-message/index.ts`](supabase/functions/push-new-message/index.ts) (ข้อความแชทใหม่)
   - `push-car-alerts` วางโค้ดจาก [`supabase/functions/push-car-alerts/index.ts`](supabase/functions/push-car-alerts/index.ts) (รถใหม่ตรงการค้นหา, รถที่ชอบลดราคา)
3. Edge Functions › Secrets เพิ่ม `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:อีเมลของคุณ`)
   และ `WEBHOOK_SECRET` (สุ่มข้อความยาวๆ) — คีย์ส่วนตัวอยู่ที่นี่เท่านั้น ห้ามใส่ในโปรเจกต์
4. Database › Webhooks › Create 2 ตัว (type "Supabase Edge Functions", method POST, event `Insert`
   และเพิ่ม HTTP header `x-webhook-secret` = ค่าเดียวกับ `WEBHOOK_SECRET`)
   - ตาราง `public.messages` › `push-new-message`
   - ตาราง `public.car_alerts` › `push-car-alerts`
   - การเตือนก่อนนัดดูรถใช้ pg_cron (Integrations › Cron) ซึ่ง `0011` เปิดและตั้งเวลาให้ทุก 10 นาที
     ถ้ารันแล้วขึ้น notice ว่าไม่มี pg_cron ให้เปิด Cron ในแดชบอร์ดแล้วรันบล็อกท้ายไฟล์อีกครั้ง
5. ผู้ใช้กด "เปิดแจ้งเตือน" ที่หน้า **ข้อความ** หรือ **การค้นหาที่บันทึก** บนแต่ละเครื่อง
   แล้วเลือกเปิด/ปิดได้ทีละการค้นหา และที่หน้า **รถที่ชอบ** (ราคาลด) — รถใหม่เตือนได้ไม่เกิน 10 ครั้งต่อวันต่อคน

ถ้ายังไม่ได้ใส่ค่า Supabase เว็บจะทำงานใน **โหมดตัวอย่าง** ด้วยข้อมูลรถจำลองจาก `src/lib/mock-cars.ts`

## โครงสร้างหลัก

| ส่วน | ไฟล์ |
| --- | --- |
| ค้นหา / ฟิลเตอร์ | `src/app/cars/page.tsx` |
| รายละเอียดรถ + JSON-LD | `src/app/cars/[id]/page.tsx` |
| หน้ายี่ห้อ / รุ่น (SEO) | `src/app/brands/` |
| ลงขาย / แก้ไข | `src/app/sell/`, `src/components/car-form.tsx` |
| ประกาศของฉัน / รถที่ชอบ | `src/app/my/` |
| Query ข้อมูล | `src/lib/cars.ts` |
| Supabase client | `src/lib/supabase/` |
