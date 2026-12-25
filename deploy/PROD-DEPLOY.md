# ขึ้น production แบบฟรี ไม่ต้องผูกบัตร — DronePro

| ส่วน | ขึ้นที่ไหน | ค่าใช้จ่าย |
|---|---|---|
| ล็อกอิน + ฐานข้อมูล (Auth, Firestore) | Firebase **Spark plan** | ฟรี ไม่ต้องผูกบัตร |
| เวอร์ชันเว็บ | Firebase Hosting (`https://<project-id>.web.app`) | ฟรี |
| API (.NET 8) | **Render** แบบ Free (`https://dronepro-api.onrender.com`) | ฟรี ไม่ต้องผูกบัตร |
| รูปยา / รูปผลการฉีด | เก็บใน Firestore ผ่าน API (ไม่ใช้ Firebase Storage) | อยู่ในโควตาฟรีของ Firestore |
| แอป Android | APK จาก EAS แบบ Free | ฟรี (ขึ้น Google Play ต้องจ่ายค่าบัญชีครั้งเดียว 25 USD) |

**ข้อจำกัดของแบบฟรี**
- **API หลับเองเมื่อไม่มีคนใช้:** API บน Render จะหยุดทำงานเมื่อไม่มีคนเรียก 15 นาที คนแรกที่เปิดแอปหลังจากนั้นต้องรอประมาณ 1 นาทีให้ API ตื่น
- **Firestore:** มีโควตาฟรีรายวันและพื้นที่ 1 GiB รูปที่แอปย่อแล้วมีขนาดราว 100–300 KB จึงเก็บได้หลายพันรูป
- **Firebase Storage:** ใช้ไม่ได้บน Spark plan แอปจึงเก็บรูปผ่าน API ลง Firestore แทน

ทุกขั้นตอนเขียนสำหรับ Windows PowerShell ถ้าเปิดสคริปต์ไม่ได้ ให้รัน `Set-ExecutionPolicy -Scope Process Bypass` ก่อน

---

## 0. ก่อนเริ่ม

- [ ] **Build API ในเครื่องให้ผ่านก่อน:** รัน `cd api/DronePro.Api` แล้ว `dotnet build`
- [ ] **ทดสอบกับ Emulator ให้ครบทุก flow:** โดยเฉพาะการแนบรูป ซึ่งเปลี่ยนมาเก็บผ่าน API แล้ว
- [ ] **ฟอนต์:** วาง `Sarabun-Regular.ttf` และ `Sarabun-Bold.ttf` ไว้ใน `api/DronePro.Api/Fonts/` และต้อง commit ขึ้น Git ด้วย เพราะ Render build จาก repo
- [ ] **Bundle ID:** เปลี่ยน `com.example.dronepro` ใน `mobile/app.json` เป็นของคุณเอง

## 1. Firebase (Spark plan ไม่ต้องผูกบัตร)

ทำที่ https://console.firebase.google.com

1. Add project ตั้งชื่อ เช่น `dronepro-prod` แล้วจด **Project ID** ไว้ ไม่ต้องกด Upgrade
2. **Authentication:** Get started แล้วเปิด **Email/Password**
3. **Firestore Database:** Create database เลือก **Native mode**, location `asia-southeast1`, start in **production mode**
4. **Project settings > Your apps:** Add app แล้วเลือก **Web** จดค่า `apiKey`, `authDomain`, `projectId` และ `appId` ไว้
5. **Project settings > Service accounts:** กด **Generate new private key** จะได้ไฟล์ JSON มา
   - เปลี่ยนชื่อไฟล์เป็น `service-account.json`
   - **ห้าม commit ไฟล์นี้ขึ้น Git** (.gitignore กันไว้แล้ว) ใช้แค่อัปโหลดเข้า Render ในข้อ 3

## 2. เอาโค้ดขึ้น GitHub

Render ดึงโค้ดไป build จาก GitHub จึงต้องสร้าง repository ก่อน ตั้งเป็น Private ได้

```powershell
cd D:\Working\RApp_Project\DronePro-project\dronepro
git init
git add .
git commit -m "DronePro"
git branch -M main
git remote add origin https://github.com/<ชื่อคุณ>/dronepro.git
git push -u origin main
```

ก่อน push ให้เช็กว่ามีไฟล์ฟอนต์ใน `api/DronePro.Api/Fonts/` และไม่มี `service-account.json` หรือ `.env` ติดไปด้วย (ดูได้จาก `git status`)

## 3. Deploy API ขึ้น Render

1. สมัครที่ https://dashboard.render.com ด้วยบัญชี GitHub
2. กด **New > Blueprint** แล้วเลือก repo `dronepro` Render จะอ่านไฟล์ `render.yaml` ที่รากของโปรเจกต์
3. Render จะถามค่าที่ต้องใส่:
   - `Firebase__ProjectId` ใส่ Project ID
   - `Cors__Origins__0` ใส่ `https://<project-id>.web.app`
   - `Cors__Origins__1` ใส่ `https://<project-id>.firebaseapp.com`
4. กด Apply แล้วรอ build ครั้งแรกเสร็จ ประมาณ 5–10 นาที
5. ไปที่ service `dronepro-api` > **Environment** > **Secret Files** > Add Secret File
   - Filename: `service-account.json`
   - Contents: วางเนื้อหาไฟล์ JSON จากข้อ 1.5 ทั้งไฟล์
   - กด Save แล้ว Render จะ deploy ใหม่ให้
6. เปิด `https://dronepro-api.onrender.com/health` ต้องเห็น `{"ok":true,...}` ถ้าชื่อ service ซ้ำกับคนอื่น URL จะต่างไปเล็กน้อย ดู URL จริงได้ที่หน้า service
7. จด URL นี้ไว้ใช้ในข้อ 4

ถ้า build ไม่ผ่าน ดูที่ service > **Logs** ถ้า Render ขอให้ใส่บัตรเพื่อยืนยันตัวตน เป็นเงื่อนไขของบางบัญชี ทางเลือกอื่นดูในข้อ 7

## 4. ใส่ค่าในแอป

| ไฟล์ | แก้อะไร |
|---|---|
| `deploy/config.ps1` | `$ProjectId` |
| `firebase/.firebaserc` | `your-firebase-project-id` → Project ID |
| `mobile/.env.production` | คัดลอกจาก `.env.production.example` ใส่ค่า Web app config และ `EXPO_PUBLIC_API_URL=https://dronepro-api.onrender.com` |
| `mobile/eas.json` | ค่าชุดเดียวกันในส่วน `build.base.env` |

## 5. Deploy เว็บและ Firestore rules

```powershell
npm i -g firebase-tools
firebase login
.\deploy\deploy-web.ps1
```

1. เปิด `https://<project-id>.web.app` แล้วสมัครบัญชีแรก
2. ไปที่ "ตั้งค่า" ใส่ข้อมูลร้าน
3. ทดสอบจดคิว 1 งาน แนบรูป บินเสร็จ รับเงิน แล้วออกใบเสร็จ PDF

## 6. แอป Android (APK ฟรี)

```powershell
npm i -g eas-cli
eas login
cd mobile
eas init                                   # ผูกกับโปรเจกต์ใน expo.dev (ครั้งแรก)
eas build -p android --profile preview     # ได้ลิงก์ดาวน์โหลด APK
```

- ส่งลิงก์ APK ให้ทีมลงเครื่องได้เลย (ต้องอนุญาต "ติดตั้งจากแหล่งที่ไม่รู้จัก" ในเครื่อง)
- **แผนที่บน Android:** ต้องมี Google Maps API key ซึ่งสร้างได้ที่ Google Cloud Console แต่การใช้ Maps SDK ต้องผูก billing ถ้ายังไม่ผูกบัตร แผนที่ในแอป Android จะเป็นพื้นที่ว่าง ปุ่มใช้ GPS วางลิงก์ และนำทางยังใช้ได้ปกติ ส่วน iOS และเว็บไม่ต้องใช้ key
- **ห้ามลบค่า `android.config.googleMaps.apiKey` ใน `app.json`** แม้ยังไม่มี key จริง ให้ปล่อยค่าตัวอย่างไว้ ถ้าลบออก แอปอาจปิดตัวเองตอนเปิดหน้าที่มีแผนที่
- **ขึ้นสโตร์ (ไม่ฟรี):** Google Play จ่ายครั้งเดียว 25 USD ส่วน App Store ปีละ 99 USD รายละเอียดอยู่ในหัวข้อ "เมื่อพร้อมผูกบัตร"

## 7. ถ้า Render ใช้ไม่ได้

API เป็น Docker ธรรมดา จึงย้ายไปบริการอื่นที่รัน Docker ได้แบบฟรีโดยไม่ต้องแก้โค้ด ตั้งค่าตัวแปรชุดเดียวกับใน `render.yaml` และวางไฟล์ service account แล้วชี้ `GOOGLE_APPLICATION_CREDENTIALS` ไปที่ไฟล์นั้น เงื่อนไขแบบฟรีของแต่ละเจ้าเปลี่ยนบ่อย ควรเช็กก่อนสมัคร

## หลังขึ้นระบบ

- **Firestore usage:** ดูที่ Firestore > Usage ถ้าเกินโควตาฟรีรายวัน ระบบจะหยุดรับคำขอจนวันถัดไป ไม่ถูกเก็บเงินเพราะไม่ได้ผูกบัตร
- **สำรองข้อมูล:** บน Spark plan ยังไม่มี backup อัตโนมัติ ควรส่งออกรายงาน PDF เก็บไว้เป็นระยะ หรือย้ายไป Blaze เมื่อมีข้อมูลสำคัญเยอะขึ้น
- **Log ของ API:** ดูได้ที่ Render > dronepro-api > Logs

## อัปเดตเวอร์ชันถัดไป

| เปลี่ยนอะไร | ทำอะไร |
|---|---|
| API | `git push` แล้ว Render จะ build และ deploy ให้อัตโนมัติ |
| เว็บ / rules | `.\deploy\deploy-web.ps1` |
| แอป Android | `eas build -p android --profile preview` แล้วส่งลิงก์ใหม่ |

## เมื่อพร้อมผูกบัตร (ไม่ต้องรีบ)

- **API ไม่ต้องรอตื่น:** ย้าย API ไป Cloud Run ด้วยสคริปต์ใน `deploy/cloud-run/` หรือใช้ Render แบบเสียเงิน
- **ไม่ต้องย้ายข้อมูล:** อัปเกรด Firebase เป็น Blaze แล้วข้อมูลและรูปใน Firestore ใช้ต่อได้ทันที
- **ขึ้นสโตร์:** `eas build -p android --profile production` แล้วตามด้วย `eas submit` ต้องมีนโยบายความเป็นส่วนตัวและปุ่มลบบัญชีในแอปก่อน
