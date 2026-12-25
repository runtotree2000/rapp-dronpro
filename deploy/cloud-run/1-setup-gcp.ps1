# (ทางเลือก ต้องผูกบัตร/Blaze) ทำครั้งเดียว: เปิดบริการที่ต้องใช้ และสร้าง service account ให้ API อ่าน/เขียน Firestore ได้
# ต้องติดตั้ง Google Cloud CLI และรัน `gcloud auth login` ก่อน
$ErrorActionPreference = "Stop"
. "$PSScriptRoot\..\config.ps1"

gcloud config set project $ProjectId; Check "เลือกโปรเจกต์"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com firestore.googleapis.com
Check "เปิดบริการ"

$exists = gcloud iam service-accounts list --project $ProjectId --filter "email:$ApiSa" --format "value(email)"
if (-not $exists) {
  gcloud iam service-accounts create dronepro-api --display-name "DronePro API" --project $ProjectId
  Check "สร้าง service account"
}
gcloud projects add-iam-policy-binding $ProjectId --member "serviceAccount:$ApiSa" --role "roles/datastore.user" --condition=None | Out-Null
Check "ให้สิทธิ์ Firestore"

Write-Host "เรียบร้อย: เปิดบริการและสร้าง service account $ApiSa แล้ว" -ForegroundColor Green
