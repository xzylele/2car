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

3. คัดลอก `.env.example` เป็น `.env.local` แล้วใส่ค่า

   | ตัวแปร | ที่มา |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project Settings › Data API |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings › API Keys (`sb_publishable_…`) |
   | `NEXT_PUBLIC_SITE_URL` | URL จริงของเว็บ (ใช้ใน sitemap / SEO) |
   | `NEXT_PUBLIC_AUTH_GOOGLE` | `true` เมื่อเปิด Google provider ใน Supabase แล้ว |

   ห้ามใส่ secret key (`sb_secret_…`) ในตัวแปร `NEXT_PUBLIC_`

4. ใน Supabase › Authentication › URL Configuration เพิ่ม Redirect URL
   `http://localhost:3000/**` (และโดเมนจริงตอน deploy)

5. รัน

   ```bash
   npm run dev
   ```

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
