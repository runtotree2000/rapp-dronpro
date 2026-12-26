using System.Text.Json.Serialization;
using Google.Cloud.Firestore;

namespace DronePro.Api.Models;

// โครงสร้างใน Firestore
//   businesses/{uid}                 -> BusinessSettings (ข้อมูลร้าน ราคา ผู้ช่วย วันปิดรับงาน เลขใบเสร็จล่าสุด)
//   businesses/{uid}/jobs/{jobId}    -> Job
//   businesses/{uid}/expenses/{id}   -> Expense
//   businesses/{uid}/photos/{id}     -> Photo (รูป JPEG/PNG/WebP)
// วันที่เก็บเป็นสตริง "yyyy-MM-dd" (เวลาไทย) เพื่อ query ช่วงวันได้ตรงๆ และไม่เพี้ยนเรื่อง time zone

[FirestoreData]
public class Chem
{
    /// <summary>herb | insect | fungi | hormone | other</summary>
    [FirestoreProperty] public string Type { get; set; } = "insect";
    [FirestoreProperty] public string Name { get; set; } = "";
    [FirestoreProperty] public string Dose { get; set; } = "";
}

/// <summary>ค่ายาที่เก็บจากลูกค้า (กรณีร้านจัดหายาให้) แยกรายการ</summary>
[FirestoreData]
public class ChemCharge
{
    [FirestoreProperty] public string Name { get; set; } = "";
    [FirestoreProperty] public double Amount { get; set; }
}

[FirestoreData]
public class SprayResult
{
    /// <summary>good | mid | bad</summary>
    [FirestoreProperty] public string Rating { get; set; } = "good";
    [FirestoreProperty] public string Date { get; set; } = "";
    [FirestoreProperty] public string Note { get; set; } = "";
    [FirestoreProperty] public List<string> Photos { get; set; } = new();
}

[FirestoreData]
public class Job
{
    [FirestoreDocumentId] public string? Id { get; set; }

    [FirestoreProperty] public string Date { get; set; } = "";
    [FirestoreProperty] public string Time { get; set; } = "07:00";
    [FirestoreProperty] public string Farmer { get; set; } = "";
    [FirestoreProperty] public string Phone { get; set; } = "";
    [FirestoreProperty] public string Loc { get; set; } = "";
    [FirestoreProperty] public double? Lat { get; set; }
    [FirestoreProperty] public double? Lng { get; set; }

    /// <summary>spray | fert | seed</summary>
    [FirestoreProperty] public string Service { get; set; } = "spray";
    [FirestoreProperty] public double Rai { get; set; }
    [FirestoreProperty] public double Rate { get; set; }

    [FirestoreProperty] public string Assistant { get; set; } = "";
    [FirestoreProperty] public double AssistPay { get; set; }

    /// <summary>pending | done | cancel</summary>
    [FirestoreProperty] public string Status { get; set; } = "pending";
    [FirestoreProperty] public List<int> Checks { get; set; } = new();
    [FirestoreProperty] public string Note { get; set; } = "";

    [FirestoreProperty] public List<Chem> Chems { get; set; } = new();
    [FirestoreProperty] public List<string> Photos { get; set; } = new();
    [FirestoreProperty] public SprayResult? Result { get; set; }

    [FirestoreProperty] public List<ChemCharge> ChemItems { get; set; } = new();
    [FirestoreProperty] public double Discount { get; set; }
    [FirestoreProperty] public string PayMethod { get; set; } = "";
    [FirestoreProperty] public string PayNote { get; set; } = "";
    [FirestoreProperty] public bool Paid { get; set; }
    [FirestoreProperty] public string? PaidAt { get; set; }
    [FirestoreProperty] public string? ReceiptNo { get; set; }

    [FirestoreProperty] public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    [FirestoreProperty] public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // ค่าที่คำนวณ ไม่เก็บลง Firestore แต่ส่งออกใน JSON
    /// <summary>ค่าบริการบิน = ไร่ × ราคาต่อไร่</summary>
    public double Gross => Rai * Rate;
    /// <summary>ค่ายารวม</summary>
    public double ChemFee => ChemItems.Sum(c => c.Amount);
    /// <summary>ยอดรวมก่อนส่วนลด = ค่าบริการ + ค่ายา</summary>
    public double Total => Gross + ChemFee;
    /// <summary>ยอดสุทธิ = ยอดรวม − ส่วนลด</summary>
    public double Net => Total - Discount;
}

[FirestoreData]
public class Expense
{
    [FirestoreDocumentId] public string? Id { get; set; }
    [FirestoreProperty] public string Date { get; set; } = "";
    [FirestoreProperty] public string Cat { get; set; } = "";
    [FirestoreProperty] public double Amount { get; set; }
    [FirestoreProperty] public string Note { get; set; } = "";
    [FirestoreProperty] public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// รูปยา/รูปผลการฉีด เก็บใน Firestore (ใช้ได้บน Spark plan ที่ไม่มี Cloud Storage)
/// แอปย่อรูปก่อนส่ง จึงไม่เกิน ~300 KB ต่อรูป (เอกสาร Firestore จำกัด 1 MiB)
/// businesses/{uid}/photos/{id}
/// </summary>
[FirestoreData]
public class Photo
{
    [FirestoreDocumentId] public string? Id { get; set; }
    [FirestoreProperty] public string ContentType { get; set; } = "image/jpeg";
    [FirestoreProperty] public Blob Data { get; set; } = Blob.CopyFrom(Array.Empty<byte>());
    [FirestoreProperty] public string Folder { get; set; } = "chems";
    [FirestoreProperty] public int Size { get; set; }
    [FirestoreProperty] public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

[FirestoreData]
public class BusinessSettings
{
    [FirestoreProperty] public string BizName { get; set; } = "DronePro บริการโดรนเกษตร";
    [FirestoreProperty] public string BizPhone { get; set; } = "";
    [FirestoreProperty] public string BizAddr { get; set; } = "";
    [FirestoreProperty] public string TaxId { get; set; } = "";
    [FirestoreProperty] public string PromptPay { get; set; } = "";

    [FirestoreProperty] public Dictionary<string, double> Rates { get; set; } = new()
    {
        ["spray"] = 60, ["fert"] = 50, ["seed"] = 50
    };
    [FirestoreProperty] public double MaxRai { get; set; } = 300;
    [FirestoreProperty] public double AssistRate { get; set; } = 5;
    [FirestoreProperty] public List<string> Assistants { get; set; } = new();
    [FirestoreProperty] public List<string> ClosedDays { get; set; } = new();

    /// <summary>เลขลำดับใบเสร็จล่าสุด เพิ่มใน transaction เท่านั้น</summary>
    [FirestoreProperty] public int ReceiptSeq { get; set; }
}

public static class Catalog
{
    public static readonly IReadOnlyDictionary<string, string> Services = new Dictionary<string, string>
    {
        ["spray"] = "ฉีดพ่น", ["fert"] = "หว่านปุ๋ย", ["seed"] = "หว่านข้าว"
    };

    public static readonly IReadOnlyDictionary<string, string> ChemTypes = new Dictionary<string, string>
    {
        ["herb"] = "ยาฆ่าหญ้า",
        ["insect"] = "ยาฆ่าแมลง",
        ["fungi"] = "ยาป้องกันเชื้อรา/โรคพืช",
        ["hormone"] = "ฮอร์โมน/อาหารเสริมทางใบ",
        ["other"] = "อื่นๆ"
    };

    public static readonly IReadOnlyDictionary<string, string> Ratings = new Dictionary<string, string>
    {
        ["good"] = "ได้ผลดี", ["mid"] = "พอใช้", ["bad"] = "ไม่ได้ผล"
    };

    public const string AssistCat = "ค่าจ้างผู้ช่วยนักบิน";

    public static readonly string[] ExpenseCats =
    {
        AssistCat, "น้ำมันเครื่องปั่นไฟ/ค่าชาร์จ", "ซ่อมบำรุง/อะไหล่", "แบตเตอรี่", "ค่าเดินทาง", "อื่นๆ"
    };

    public const string PayCredit = "เครดิต (ค้างไว้)";
    public static readonly string[] PayMethods = { "เงินสด", "โอน/พร้อมเพย์", PayCredit };

    public static readonly string[] PreflightChecks =
    {
        "เช็กพิกัดและทางเข้าแปลงแล้ว", "แบตเตอรี่ชาร์จเต็ม", "เตรียมสาร/ปุ๋ย/เมล็ดครบ", "ลมไม่แรง ฝนไม่ตก", "โทรนัดลูกค้าแล้ว"
    };
}
