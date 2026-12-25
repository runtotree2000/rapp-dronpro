using System.Globalization;
using System.Security.Claims;
using System.Text;
using Google.Cloud.Firestore;
using Microsoft.AspNetCore.Mvc;

namespace DronePro.Api.Infrastructure;

public class NotFoundException(string message) : Exception(message);
public class BadInputException(string message) : Exception(message);

/// <summary>แปลง exception เป็น ProblemDetails ภาษาไทย</summary>
public class ErrorMiddleware(RequestDelegate next, ILogger<ErrorMiddleware> log)
{
    public async Task Invoke(HttpContext ctx)
    {
        try { await next(ctx); }
        catch (Exception ex) when (ex is NotFoundException or BadInputException)
        {
            var status = ex is NotFoundException ? 404 : 400;
            ctx.Response.StatusCode = status;
            await ctx.Response.WriteAsJsonAsync(new ProblemDetails { Status = status, Title = ex.Message });
        }
        catch (Exception ex)
        {
            log.LogError(ex, "Unhandled error");
            ctx.Response.StatusCode = 500;
            await ctx.Response.WriteAsJsonAsync(new ProblemDetails { Status = 500, Title = "เกิดข้อผิดพลาดในระบบ" });
        }
    }
}

public static class UserExtensions
{
    /// <summary>Firebase uid จาก ID token (claim user_id หรือ sub)</summary>
    public static string Uid(this ClaimsPrincipal user) =>
        user.FindFirst("user_id")?.Value
        ?? user.FindFirst("sub")?.Value
        ?? user.FindFirst(ClaimTypes.NameIdentifier)?.Value
        ?? throw new UnauthorizedAccessException();
}

/// <summary>ทางลัดไปยังเอกสารของแต่ละร้าน</summary>
public class Db(FirestoreDb db)
{
    public FirestoreDb Raw => db;
    public DocumentReference Biz(string uid) => db.Collection("businesses").Document(uid);
    public CollectionReference Jobs(string uid) => Biz(uid).Collection("jobs");
    public CollectionReference Expenses(string uid) => Biz(uid).Collection("expenses");
    public CollectionReference Photos(string uid) => Biz(uid).Collection("photos");
}

/// <summary>วันที่/เงินแบบไทย ใช้ทั้งใบเสร็จและรายงาน</summary>
public static class Thai
{
    public static readonly string[] Wd = { "อา", "จ", "อ", "พ", "พฤ", "ศ", "ส" };
    public static readonly string[] MonShort = { "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค." };
    public static readonly string[] MonFull = { "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม" };

    private static readonly TimeZoneInfo Tz = TimeZoneInfo.FindSystemTimeZoneById("Asia/Bangkok");

    public static DateOnly Today() => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, Tz));
    public static string Ymd(DateOnly d) => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
    public static DateOnly Parse(string ymd) =>
        DateOnly.TryParseExact(ymd, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d)
            ? d : throw new BadInputException($"วันที่ไม่ถูกต้อง: {ymd}");

    public static int Be(int year) => year + 543;
    public static string Date(string ymd)
    {
        var d = Parse(ymd);
        return $"{Wd[(int)d.DayOfWeek]} {d.Day} {MonShort[d.Month - 1]} {Be(d.Year)}";
    }
    public static string DateLong(string ymd)
    {
        var d = Parse(ymd);
        return $"{d.Day} {MonFull[d.Month - 1]} {Be(d.Year)}";
    }

    public static string Money(double v) => v.ToString("#,##0.##", CultureInfo.InvariantCulture);

    /// <summary>จำนวนเงินเป็นตัวอักษร เช่น 1,140 -> หนึ่งพันหนึ่งร้อยสี่สิบบาทถ้วน</summary>
    public static string BahtText(double amount)
    {
        var satangTotal = (long)Math.Round(Math.Abs(amount) * 100, MidpointRounding.AwayFromZero);
        long baht = satangTotal / 100, satang = satangTotal % 100;
        var sb = new StringBuilder();
        sb.Append(baht == 0 ? "ศูนย์" : Big(baht.ToString(CultureInfo.InvariantCulture)));
        sb.Append("บาท");
        sb.Append(satang == 0 ? "ถ้วน" : Group(satang.ToString(CultureInfo.InvariantCulture), false) + "สตางค์");
        return sb.ToString();
    }

    private static readonly string[] Digit = { "ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า" };
    private static readonly string[] Place = { "", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน" };

    private static string Big(string s) =>
        s.Length > 6 ? Big(s[..^6]) + "ล้าน" + Group(s[^6..], true) : Group(s, false);

    private static string Group(string s, bool hasHigher)
    {
        var sb = new StringBuilder();
        int len = s.Length;
        bool higherInGroup = len > 1 && long.Parse(s[..^1]) > 0;
        for (int i = 0; i < len; i++)
        {
            int d = s[i] - '0', p = len - i - 1;
            if (d == 0) continue;
            string w = p == 1 && d == 1 ? ""
                : p == 1 && d == 2 ? "ยี่"
                : p == 0 && d == 1 && (hasHigher || higherInGroup) ? "เอ็ด"
                : Digit[d];
            sb.Append(w).Append(Place[p]);
        }
        return sb.ToString();
    }
}
