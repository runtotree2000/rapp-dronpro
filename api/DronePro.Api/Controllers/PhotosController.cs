using DronePro.Api.Infrastructure;
using DronePro.Api.Models;
using Google.Cloud.Firestore;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DronePro.Api.Controllers;

/// <summary>
/// อัปโหลด/แสดงรูป โดยเก็บใน Firestore แทน Cloud Storage (Spark plan ไม่มี Storage)
/// ที่อยู่รูปเป็น /api/photos/{uid}/{id} — id สุ่มยาวเดาไม่ได้ จึงเปิดดูได้โดยไม่ต้องส่ง token
/// (แบบเดียวกับลิงก์ดาวน์โหลดของ Firebase Storage) เพื่อให้แท็ก &lt;img&gt;/&lt;Image&gt; แสดงได้ตรงๆ
/// </summary>
[ApiController, Route("api/photos")]
public class PhotosController(Db db) : ControllerBase
{
    private const int MaxBytes = 700 * 1024;
    private static readonly HashSet<string> Types = new() { "image/jpeg", "image/png", "image/webp" };

    [HttpPost, Authorize, RequestSizeLimit(1_000_000)]
    public async Task<object> Upload(IFormFile file, [FromForm] string folder = "chems")
    {
        if (file is null || file.Length == 0) throw new BadInputException("ไม่พบไฟล์รูป");
        if (file.Length > MaxBytes) throw new BadInputException("รูปใหญ่เกิน 700 KB");
        if (!Types.Contains(file.ContentType)) throw new BadInputException("รองรับเฉพาะรูป JPEG, PNG หรือ WebP");

        using var ms = new MemoryStream();
        await file.CopyToAsync(ms);
        var uid = User.Uid();
        var doc = db.Photos(uid).Document();
        await doc.SetAsync(new Photo
        {
            ContentType = file.ContentType,
            Data = Blob.CopyFrom(ms.ToArray()),
            Folder = folder == "results" ? "results" : "chems",
            Size = (int)file.Length
        });
        return new { path = $"/api/photos/{uid}/{doc.Id}" };
    }

    [HttpGet("{uid}/{id}"), AllowAnonymous]
    public async Task<IActionResult> Get(string uid, string id)
    {
        var snap = await db.Photos(uid).Document(id).GetSnapshotAsync();
        if (!snap.Exists) return NotFound();
        var p = snap.ConvertTo<Photo>();
        Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        return File(p.Data.ByteString.ToByteArray(), p.ContentType);
    }

    /// <summary>ลบรูปของตัวเอง</summary>
    [HttpDelete("{id}"), Authorize]
    public async Task<IActionResult> Delete(string id)
    {
        await db.Photos(User.Uid()).Document(id).DeleteAsync();
        return NoContent();
    }
}
