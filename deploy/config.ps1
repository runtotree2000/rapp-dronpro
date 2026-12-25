# ===== แก้ค่าในไฟล์นี้ก่อน deploy =====
$ProjectId = "your-firebase-project-id"     # Project ID ใน Firebase Console > Project settings
# ใช้เฉพาะสคริปต์ใน deploy/cloud-run (เมื่อผูกบัตรและย้ายไป Cloud Run)
$Region    = "asia-southeast1"
$Service   = "dronepro-api"
$ApiSa     = "dronepro-api@$ProjectId.iam.gserviceaccount.com"

# หยุดสคริปต์ถ้าคำสั่งภายนอก (gcloud/firebase/npx) ล้มเหลว — PowerShell ไม่หยุดให้เอง
function Check($step) { if ($LASTEXITCODE -ne 0) { throw "ล้มเหลวที่ขั้นตอน: $step (exit code $LASTEXITCODE)" } }
