# Deploy Firestore rules และเวอร์ชันเว็บขึ้น Firebase Hosting (ใช้ได้บน Spark plan ไม่ต้องผูกบัตร)
# ต้องติดตั้ง firebase-tools (npm i -g firebase-tools) และรัน `firebase login` ก่อน
$ErrorActionPreference = "Stop"
. "$PSScriptRoot\config.ps1"

# 1) build เว็บด้วยค่าใน mobile/.env.production
Push-Location "$PSScriptRoot\..\mobile"
if (-not (Test-Path ".env.production")) { Pop-Location; throw "ยังไม่มี mobile/.env.production (คัดลอกจาก .env.production.example)" }
npx expo export --platform web --output-dir dist --clear
$code = $LASTEXITCODE; Pop-Location
if ($code -ne 0) { throw "build เว็บไม่สำเร็จ" }

# 2) deploy rules + hosting
Push-Location "$PSScriptRoot\..\firebase"
firebase deploy --only "firestore:rules,hosting" --project $ProjectId
$code = $LASTEXITCODE; Pop-Location
if ($code -ne 0) { throw "firebase deploy ไม่สำเร็จ" }

Write-Host "เว็บอยู่ที่: https://$ProjectId.web.app" -ForegroundColor Green
