# DronePro — ระบบจองคิวและบัญชีสำหรับรับจ้างบินโดรนเกษตร

| ส่วน | เทคโนโลยี | โฟลเดอร์ |
|---|---|---|
| แอปมือถือ | React Native (Expo SDK 58, Expo Router, TypeScript) | `mobile/` |
| API | ASP.NET Core 8 Web API, QuestPDF | `api/` |
| ฐานข้อมูล | Firebase Auth + Cloud Firestore (ใช้ได้บน Spark plan ฟรี) | `firebase/` |

```
แอปมือถือ ──(Firebase ID token)──▶ API .NET ──(service account)──▶ Firestore
    │                                   │
    │ ล็อกอิน (Firebase Auth)            ├─ สร้างใบเสร็จ PDF/PNG และรายงาน PDF
    └─ อัปโหลดรูปยา/ผลการฉีด ──────────▶ └─ เก็บรูปใน Firestore (businesses/{uid}/photos)
```

แอปไม่อ่านหรือเขียน Firestore ตรงๆ ข้อมูลทุกอย่างผ่าน API ส่วน Firestore rules ปิดการเข้าถึงจากฝั่ง client ไว้ทั้งหมด การคำนวณส่วนลด การออกเลขใบเสร็จ และรายงาน จึงทำที่เดียวที่ API

## ฟีเจอร์

- **คิวงาน:** สรุปงาน ไร่ และเงินที่คาดว่าจะได้ของแต่ละวัน แถบวันที่ที่สีเปลี่ยนตามความแน่นของคิว และปิดรับงานรายวันได้
- **จดคิว:**
  - ปักพิกัดแปลงบนแผนที่ (ลากหมุด ใช้ GPS หรือวางลิงก์ Google Maps)
  - เลือกประเภทงาน วันที่ (ปฏิทินไทย พ.ศ.) ราคาต่อไร่ ผู้ช่วยนักบิน และค่าจ้างผู้ช่วย
  - เตือนเมื่อจองวันที่ปิดรับงาน หรือรวมไร่แล้วเกินกำลังต่อวัน
- **งานฉีดพ่น:** เลือกประเภทยา ชื่อยา และอัตรา ผสมได้หลายตัว แนบรูปฉลากยาได้ 3 รูป และบันทึกผลการฉีดพร้อมรูปหลังฉีด
- **ประวัติลูกค้าในหน้าจดคิว:** พิมพ์ชื่อหรือเบอร์แล้วเห็นงานเก่า ยาที่เคยฉีด และผล กด "ใช้ยาชุดนี้" เพื่อคัดลอกยาเข้าคิวใหม่
- **ก่อนบิน:** แผนที่แปลง ปุ่มนำทางไป Google Maps และเช็กลิสต์ 5 ข้อ
- **รับเงิน:** ใส่ค่ายาแยกรายการ (ตั้งต้นจากยาที่ใช้ในคิว) และส่วนลดเป็นบาทหรือ % ของยอดรวม (มีปุ่มลัด) เลือกช่องทางรับเงิน และออกเลขใบเสร็จอัตโนมัติ เช่น `RC6912-0001` ผ่าน Firestore transaction จึงไม่มีเลขซ้ำ
- **ใบเสร็จ:** ส่งเป็นรูป PNG, PDF หรือข้อความ ผ่านเมนูแชร์ของเครื่อง (เช่น LINE) ในใบมีจำนวนเงินเป็นตัวอักษรไทย
- **รายงาน:**
  - ดูได้รายสัปดาห์ เดือน และปี
  - มีรายรับ รายจ่าย กำไร ยอดค้างรับ และส่วนลด
  - แยกตามประเภทงาน ประเภทยา (พร้อม % ที่ได้ผลดี) หมวดรายจ่าย และผู้ช่วยรายคน
  - ส่งออกเป็น PDF A4 ได้

## โครงสร้างข้อมูล (Firestore)

```
businesses/{uid}                 ข้อมูลร้าน ราคา ผู้ช่วย วันปิดรับงาน เลขใบเสร็จล่าสุด
businesses/{uid}/jobs/{jobId}    คิวงาน (ยา ผลการฉีด การรับเงิน ส่วนลด เลขใบเสร็จ)
businesses/{uid}/expenses/{id}   รายจ่ายที่บันทึกเอง
businesses/{uid}/photos/{id}     รูปยา/ผลการฉีด (JPEG ย่อแล้ว ~100–300 KB) เปิดดูที่ /api/photos/{uid}/{id}
```

- วันที่เก็บเป็นสตริง `yyyy-MM-dd` ตามเวลาไทย จึง query ช่วงวันได้ตรงๆ
- ชื่อฟิลด์ใน Firestore เป็นแบบ PascalCase ตาม property ภาษา C# (เช่น `Date`, `Rai`)
- ค่าจ้างผู้ช่วยของงานที่บินเสร็จนับเป็นรายจ่ายอัตโนมัติในรายงาน ไม่ต้องบันทึกซ้ำ

## เริ่มพัฒนาแบบไม่ต้องมี Firebase จริง (Emulator)

ต้องมี Node 24+ (firebase SDK 13 ต้องการ), .NET 8 SDK, Java 17+ (สำหรับ emulator) และ `npm i -g firebase-tools`

```bash
# 1) Firebase Emulator: Auth 9099, Firestore 8080
cd firebase
firebase emulators:start --project demo-dronepro

# 2) API (profile Development ต่อ emulator ให้เอง)
cd api/DronePro.Api
#    วางฟอนต์ Sarabun ใน Fonts/ ก่อน (ดู Fonts/README.md)
dotnet run          # http://localhost:5080/swagger

# 3) แอปมือถือ
cd mobile
cp .env.example .env
#    แก้ .env: EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-dronepro, EXPO_PUBLIC_FIREBASE_API_KEY=demo-key,
#              EXPO_PUBLIC_USE_EMULATOR=1, EXPO_PUBLIC_EMULATOR_HOST และ EXPO_PUBLIC_API_URL = IP เครื่องคอม
npm install
npx expo start
```

กด `w` เพื่อเปิดบนเว็บได้ (ใช้ทดสอบบนคอม) ข้อจำกัดบนเว็บ:
- แผนที่เป็นแบบดูอย่างเดียว ปักพิกัดด้วยปุ่ม "ใช้ตำแหน่งปัจจุบัน" หรือวางลิงก์ Google Maps แทนการแตะแผนที่
- ใบเสร็จและรายงานจะดาวน์โหลดเป็นไฟล์ ไม่ได้เปิดเมนูแชร์
- กล่องยืนยันใช้หน้าต่าง alert/confirm ของเบราว์เซอร์

**เปิดจากเครื่องอื่นหรือมือถือในวง LAN:** ไม่ต้องแก้ IP ใน `.env` ถ้าตั้งเป็น `localhost`/`127.0.0.1` แอปจะใช้ IP ของเครื่องที่รัน dev server ให้เอง (ดู `src/lib/host.ts`)
- Emulator ตั้งให้ฟังที่ `0.0.0.0` ไว้แล้วใน `firebase.json` และ API ฟังที่ `0.0.0.0:5080`
- บน Windows ต้องเปิด Firewall ให้พอร์ต 8081 (Expo), 9099 (Auth) และ 5080 (API)

## ขึ้น production

ดูขั้นตอนเต็มที่ [`deploy/PROD-DEPLOY.md`](deploy/PROD-DEPLOY.md) เป็นแบบฟรีไม่ต้องผูกบัตร: Firebase Spark, API ขึ้น Render (`render.yaml`), เว็บขึ้น Firebase Hosting, แอป Android เป็น APK จาก EAS ส่วน Cloud Run อยู่ใน `deploy/cloud-run/` สำหรับตอนพร้อมผูกบัตร

## ใช้กับ Firebase จริง (สรุปย่อ)

1. สร้างโปรเจกต์ที่ Firebase Console แล้วเปิด 2 บริการ (ไม่ต้องใช้ Storage):
   - **Authentication** แบบ Email/Password
   - **Firestore** เลือก region `asia-southeast1`
2. Deploy rules: `cd firebase && firebase deploy --only firestore:rules --project <project-id>`
3. API:
   - ตั้ง `Firebase:ProjectId` ใน `appsettings.json`
   - สร้าง service account (Project settings > Service accounts) แล้วชี้ไฟล์ด้วย `GOOGLE_APPLICATION_CREDENTIALS`
   - รันด้วย profile "Firebase จริง" หรือ deploy ด้วย `api/Dockerfile` ไป Render / Cloud Run
4. แอป:
   - ใส่ค่า Web app config ใน `.env` และตั้ง `EXPO_PUBLIC_USE_EMULATOR=0`
   - ใส่ URL ของ API
   - ใส่ Google Maps API key สำหรับ Android ใน `app.json` (`android.config.googleMaps.apiKey`)
5. Build ด้วย EAS: `npx eas-cli@latest build --profile development` แล้วตามด้วย preview หรือ production

## API หลัก

| Method | Path | ใช้ทำอะไร |
|---|---|---|
| GET | `/api/jobs?from=&to=` | คิวในช่วงวันที่ |
| POST / PUT / DELETE | `/api/jobs`, `/api/jobs/{id}` | จด แก้ หรือลบคิว (ตอบกลับพร้อมคำเตือน) |
| PUT | `/api/jobs/{id}/checks` | เช็กลิสต์ก่อนบิน |
| POST | `/api/jobs/{id}/complete`, `/cancel`, `/reopen` | เปลี่ยนสถานะ |
| POST / DELETE | `/api/jobs/{id}/payment` | รับเงินพร้อมส่วนลด (ออกเลขใบเสร็จ) หรือยกเลิกการรับเงิน |
| PUT | `/api/jobs/{id}/result` | ผลการฉีด |
| GET | `/api/jobs/{id}/receipt?format=pdf\|png\|text` | ใบเสร็จ |
| GET | `/api/calendar/{yyyy-MM}` | จำนวนคิวและไร่ต่อวันของเดือน |
| PUT / DELETE | `/api/calendar/closed/{date}` | ปิดหรือเปิดรับงานรายวัน |
| GET / POST / DELETE | `/api/expenses` | รายจ่าย |
| GET / PUT | `/api/settings` | ข้อมูลร้าน ราคา และผู้ช่วย |
| GET | `/api/reports?period=week\|month\|year&date=` | รายงาน (JSON) |
| GET | `/api/reports/pdf?period=&date=` | รายงาน PDF |

ไฟล์ `api/DronePro.Api/DronePro.Api.http` มีตัวอย่างคำขอสำหรับทดสอบ

## สถานะการทดสอบ

- **แอปมือถือ:** ผ่าน `tsc --noEmit` และ `expo export` (bundle Android) แล้ว แต่ยังไม่ได้รันบนเครื่องจริง
- **API:** เขียนครบแล้วแต่ยังไม่ได้ build เพราะเครื่องที่ใช้สร้างโปรเจกต์ไม่มี .NET SDK ควรรัน `dotnet build` แล้วลองผ่าน Swagger ก่อนใช้งาน
- **ฟอนต์:** ยังไม่ได้ใส่ไฟล์ฟอนต์ Sarabun มาให้ ต้องดาวน์โหลดเองตาม `Fonts/README.md`

## ที่ยังไม่ได้ทำ (แนะนำเป็นขั้นต่อไป)

- ระบบหลายผู้ใช้ในร้านเดียว เช่น นักบินหลายคนหรือผู้ช่วยล็อกอินเอง ตอนนี้ 1 บัญชีเท่ากับ 1 ร้าน
- ใช้งานตอนไม่มีเน็ต (offline queue) และแจ้งเตือนคิวพรุ่งนี้ (push notification)
- ต้นทุนยาต่อไร่ เพื่อดูกำไรจริงของงานที่ร้านจัดหายาเอง
- ลบรูปเมื่อกดลบรูปออกจากงาน (ตอนนี้ลบให้เฉพาะตอนลบทั้งคิว)
