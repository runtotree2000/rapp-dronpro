using DronePro.Api.Infrastructure;
using DronePro.Api.Models;
using Google.Cloud.Firestore;

namespace DronePro.Api.Services;

public class SettingsService(Db db)
{
    /// <summary>อ่านการตั้งค่า ถ้ายังไม่มี (ผู้ใช้ใหม่) สร้างค่าเริ่มต้นให้</summary>
    public async Task<BusinessSettings> GetAsync(string uid)
    {
        var snap = await db.Biz(uid).GetSnapshotAsync();
        if (snap.Exists) return snap.ConvertTo<BusinessSettings>();
        var s = new BusinessSettings();
        await db.Biz(uid).SetAsync(s);
        return s;
    }

    public async Task<BusinessSettings> UpdateAsync(string uid, SettingsInput input)
    {
        var s = await GetAsync(uid);
        s.BizName = input.BizName.Trim();
        s.BizPhone = input.BizPhone.Trim();
        s.BizAddr = input.BizAddr.Trim();
        s.TaxId = input.TaxId.Trim();
        s.PromptPay = input.PromptPay.Trim();
        foreach (var (k, v) in input.Rates)
            if (Catalog.Services.ContainsKey(k) && v >= 0) s.Rates[k] = v;
        s.MaxRai = input.MaxRai;
        s.AssistRate = input.AssistRate;
        s.Assistants = input.Assistants.Select(a => a.Trim()).Where(a => a.Length > 0).Distinct().ToList();
        // ReceiptSeq และ ClosedDays ไม่แก้จากที่นี่
        await db.Biz(uid).SetAsync(s, SetOptions.MergeFields(
            "BizName", "BizPhone", "BizAddr", "TaxId", "PromptPay", "Rates", "MaxRai", "AssistRate", "Assistants"));
        return s;
    }

    public async Task<List<string>> SetClosedAsync(string uid, string date, bool closed)
    {
        Thai.Parse(date);
        await GetAsync(uid);
        await db.Biz(uid).UpdateAsync("ClosedDays",
            closed ? FieldValue.ArrayUnion(date) : FieldValue.ArrayRemove(date));
        return (await GetAsync(uid)).ClosedDays;
    }
}
