# (ทางเลือก ต้องผูกบัตร/Blaze) Build และ deploy API ขึ้น Cloud Run (build บน Cloud Build จาก api/Dockerfile ไม่ต้องมี Docker ในเครื่อง)
# ก่อนรัน: วางฟอนต์ Sarabun-Regular.ttf / Sarabun-Bold.ttf ใน api/DronePro.Api/Fonts/
$ErrorActionPreference = "Stop"
. "$PSScriptRoot\..\config.ps1"

$fonts = Get-ChildItem "$PSScriptRoot\..\..\api\DronePro.Api\Fonts\*.ttf" -ErrorAction SilentlyContinue
if (-not $fonts) { throw "ยังไม่มีฟอนต์ใน api/DronePro.Api/Fonts (ดู Fonts/README.md) ใบเสร็จภาษาไทยจะเพี้ยน" }

$envVars = @(
  "ASPNETCORE_ENVIRONMENT=Production",
  "Firebase__ProjectId=$ProjectId",
  "Firebase__AuthEmulator=false",
  "Cors__Origins__0=https://$ProjectId.web.app",
  "Cors__Origins__1=https://$ProjectId.firebaseapp.com"
) -join ","

gcloud run deploy $Service `
  --source "$PSScriptRoot\..\..\api" `
  --region $Region `
  --service-account $ApiSa `
  --set-env-vars $envVars `
  --allow-unauthenticated `
  --memory 1Gi --cpu 1 --min-instances 0 --max-instances 5 `
  --project $ProjectId
Check "deploy Cloud Run"

$url = gcloud run services describe $Service --region $Region --project $ProjectId --format "value(status.url)"
Write-Host "API อยู่ที่: $url" -ForegroundColor Green
Write-Host "ทดสอบ: $url/health"
Write-Host "นำ URL นี้ไปใส่ EXPO_PUBLIC_API_URL ใน mobile/.env.production และ mobile/eas.json"
