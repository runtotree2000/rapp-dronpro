# Deploy Firestore rules และเวอร์ชันเว็บขึ้น Firebase Hosting (ใช้ได้บน Spark plan ไม่ต้องผูกบัตร)
# ต้องติดตั้ง firebase-tools (npm i -g firebase-tools) และรัน `firebase login` ก่อน
$ErrorActionPreference = "Stop"
. "$PSScriptRoot\config.ps1"

# 1) build เว็บด้วยค่าใน mobile/.env.production
Push-Location "$PSScriptRoot\..\mobile"
if (-not (Test-Path ".env.production")) { Pop-Location; throw "ยังไม่มี mobile/.env.production (คัดลอกจาก .env.production.example)" }
# โฟลเดอร์ที่เพิ่งแตกจาก zip ยังไม่มี node_modules ต้องติดตั้งก่อน ไม่งั้น expo หา react-native/react-native-web ไม่เจอ
if (-not (Test-Path "node_modules\react-native-web")) {
  npm install
  if ($LASTEXITCODE -ne 0) { Pop-Location; throw "npm install ไม่สำเร็จ" }
}
# build ลง firebase/public เพราะ Firebase CLI ไม่ยอมให้โฟลเดอร์เว็บอยู่นอกโฟลเดอร์ firebase
npx expo export --platform web --output-dir ..\firebase\public --clear
$code = $LASTEXITCODE; Pop-Location
if ($code -ne 0) { throw "build เว็บไม่สำเร็จ" }

# 2) deploy rules + hosting
Push-Location "$PSScriptRoot\..\firebase"
firebase deploy --only "firestore:rules,hosting" --project $ProjectId
$code = $LASTEXITCODE; Pop-Location
if ($code -ne 0) { throw "firebase deploy ไม่สำเร็จ" }

Write-Host "เว็บอยู่ที่: https://$ProjectId.web.app" -ForegroundColor Green
