using DronePro.Api.Infrastructure;
using DronePro.Api.Models;
using Google.Cloud.Firestore;

namespace DronePro.Api.Services;

public class JobService(Db db, SettingsService settings)
{
    // หมายเหตุ: ชื่อฟิลด์ใน Firestore = ชื่อ property ภาษา C# (เช่น "Date")

    public async Task<List<Job>> ListAsync(string uid, string from, string to)
    {
        Thai.Parse(from); Thai.Parse(to);
        var snap = await db.Jobs(uid)
            .WhereGreaterThanOrEqualTo("Date", from)
            .WhereLessThanOrEqualTo("Date", to)
            .OrderBy("Date")
            .GetSnapshotAsync();
        return snap.Documents.Select(d => d.ConvertTo<Job>()).OrderBy(j => j.Date).ThenBy(j => j.Time).ToList();
    }

    public async Task<Job> GetAsync(string uid, string id)
    {
        var snap = await db.Jobs(uid).Document(id).GetSnapshotAsync();
        if (!snap.Exists) throw new NotFoundException("ไม่พบคิวงานนี้");
        return snap.ConvertTo<Job>();
    }

    public async Task<JobSaveResult> CreateAsync(string uid, JobInput input)
    {
        var s = await settings.GetAsync(uid);
        var job = new Job();
        Apply(job, input, s);
        var doc = db.Jobs(uid).Document();
        await doc.SetAsync(job);
        job.Id = doc.Id;
        return new JobSaveResult(job, await WarningsAsync(uid, job, s));
    }

    public async Task<JobSaveResult> UpdateAsync(string uid, string id, JobInput input)
    {
        var s = await settings.GetAsync(uid);
        var job = await GetAsync(uid, id);
        Apply(job, input, s);
        job.UpdatedAt = DateTime.UtcNow;
        await db.Jobs(uid).Document(id).SetAsync(job);
        return new JobSaveResult(job, await WarningsAsync(uid, job, s));
    }

    /// <summary>ลบคิว พร้อมรูปของคิวนั้นที่เก็บใน Firestore</summary>
    public async Task DeleteAsync(string uid, string id)
    {
        var snap = await db.Jobs(uid).Document(id).GetSnapshotAsync();
        if (!snap.Exists) return;
        var job = snap.ConvertTo<Job>();
        var prefix = $"/api/photos/{uid}/";
        var photoIds = job.Photos.Concat(job.Result?.Photos ?? new())
            .Where(p => p.StartsWith(prefix)).Select(p => p[prefix.Length..]).Where(p => p.Length > 0 && !p.Contains('/'));
        var batch = db.Raw.StartBatch();
        foreach (var pid in photoIds) batch.Delete(db.Photos(uid).Document(pid));
        batch.Delete(db.Jobs(uid).Document(id));
        await batch.CommitAsync();
    }

    private static void Apply(Job job, JobInput i, BusinessSettings s)
    {
        job.Date = Thai.Ymd(Thai.Parse(i.Date));
        job.Time = i.Time;
        job.Farmer = i.Farmer.Trim();
        job.Phone = i.Phone.Trim();
        job.Loc = i.Loc.Trim();
        if ((i.Lat is null) != (i.Lng is null)) throw new BadInputException("ต้องมีทั้งละติจูดและลองจิจูด");
        job.Lat = i.Lat; job.Lng = i.Lng;
        job.Service = i.Service;
        job.Rai = i.Rai;
        job.Rate = i.Rate ?? s.Rates.GetValueOrDefault(i.Service, 0);
        job.Assistant = i.Assistant.Trim();
        job.AssistPay = job.Assistant.Length == 0 ? 0 : i.AssistPay ?? Math.Round(job.Rai * s.AssistRate);
        job.Note = i.Note.Trim();
        if (job.Service == "spray")
        {
            foreach (var c in i.Chems)
                if (!Catalog.ChemTypes.ContainsKey(c.Type)) throw new BadInputException($"ประเภทยาไม่ถูกต้อง: {c.Type}");
            job.Chems = i.Chems.Select(c => new Chem { Type = c.Type, Name = c.Name.Trim(), Dose = c.Dose.Trim() }).ToList();
            job.Photos = i.Photos.Take(3).ToList();
        }
        else
        {
            job.Chems = new(); job.Photos = new();
        }
    }

    private async Task<List<string>> WarningsAsync(string uid, Job job, BusinessSettings s)
    {
        var w = new List<string>();
        if (s.ClosedDays.Contains(job.Date)) w.Add("วันนี้ตั้งค่าไว้ว่าไม่รับงาน ควรแจ้งลูกค้า");
        var sameDay = await ListAsync(uid, job.Date, job.Date);
        var rai = sameDay.Where(j => j.Status != "cancel").Sum(j => j.Rai);
        if (rai > s.MaxRai) w.Add($"วันนี้รวม {Thai.Money(rai)} ไร่ เกินกำลัง {Thai.Money(s.MaxRai)} ไร่/วัน");
        return w;
    }

    private async Task<Job> PatchAsync(string uid, string id, Action<Job> change)
    {
        var job = await GetAsync(uid, id);
        change(job);
        job.UpdatedAt = DateTime.UtcNow;
        await db.Jobs(uid).Document(id).SetAsync(job);
        return job;
    }

    public Task<Job> SetChecksAsync(string uid, string id, List<int> checks) => PatchAsync(uid, id, j =>
        j.Checks = checks.Where(c => c >= 0 && c < Catalog.PreflightChecks.Length).Distinct().OrderBy(c => c).ToList());

    public Task<Job> CompleteAsync(string uid, string id) => PatchAsync(uid, id, j =>
    {
        if (j.Status == "cancel") throw new BadInputException("คิวนี้ถูกยกเลิกแล้ว");
        j.Status = "done";
    });

    public Task<Job> CancelAsync(string uid, string id) => PatchAsync(uid, id, j =>
    {
        if (j.Paid) throw new BadInputException("งานนี้รับเงินแล้ว ยกเลิกการรับเงินก่อน");
        j.Status = "cancel";
    });

    public Task<Job> ReopenAsync(string uid, string id) => PatchAsync(uid, id, j =>
    {
        j.Status = "pending"; j.Paid = false; j.PaidAt = null; j.Discount = 0; j.PayMethod = ""; j.PayNote = "";
    });

    /// <summary>
    /// รับเงิน + ส่วนลด ทำใน transaction เดียวกับการออกเลขใบเสร็จ เพื่อไม่ให้เลขซ้ำ
    /// </summary>
    public async Task<Job> PayAsync(string uid, string id, PaymentInput p)
    {
        if (!Catalog.PayMethods.Contains(p.Method)) throw new BadInputException("ช่องทางรับเงินไม่ถูกต้อง");
        var jobRef = db.Jobs(uid).Document(id);
        var bizRef = db.Biz(uid);
        await settings.GetAsync(uid); // ให้แน่ใจว่ามีเอกสารร้าน

        return await db.Raw.RunTransactionAsync(async tx =>
        {
            var jSnap = await tx.GetSnapshotAsync(jobRef);
            if (!jSnap.Exists) throw new NotFoundException("ไม่พบคิวงานนี้");
            var sSnap = await tx.GetSnapshotAsync(bizRef);
            var s = sSnap.ConvertTo<BusinessSettings>();
            var job = jSnap.ConvertTo<Job>();
            if (job.Status == "cancel") throw new BadInputException("คิวนี้ถูกยกเลิกแล้ว");

            if (p.ChemItems.Any(c => c.Amount < 0 || c.Amount > 1_000_000)) throw new BadInputException("ค่ายาไม่ถูกต้อง");
            job.ChemItems = p.ChemItems
                .Select(c => new ChemCharge { Name = c.Name.Trim(), Amount = Math.Round(c.Amount, 2) })
                .Where(c => c.Amount > 0 || c.Name.Length > 0).ToList();
            var total = job.Total; // ค่าบริการ + ค่ายา
            var discount = p.DiscountType == "pct" ? Math.Round(total * p.DiscountValue / 100) : p.DiscountValue;
            if (discount < 0 || discount > total) throw new BadInputException("ส่วนลดต้องไม่เกินยอดรวม");

            var paid = p.Method != Catalog.PayCredit;
            job.Status = "done";
            job.Discount = discount;
            job.PayMethod = p.Method;
            job.PayNote = p.Note.Trim();
            job.PaidAt = paid ? (job.Paid && job.PaidAt is not null ? job.PaidAt : Thai.Ymd(Thai.Today())) : null;
            job.Paid = paid;
            job.UpdatedAt = DateTime.UtcNow;

            if (paid && string.IsNullOrEmpty(job.ReceiptNo))
            {
                var seq = s.ReceiptSeq + 1;
                var d = Thai.Parse(job.PaidAt!);
                job.ReceiptNo = $"RC{Thai.Be(d.Year) % 100:00}{d.Month:00}-{seq:0000}";
                tx.Update(bizRef, "ReceiptSeq", seq);
            }
            tx.Set(jobRef, job);
            job.Id = id;
            return job;
        });
    }

    public Task<Job> UndoPayAsync(string uid, string id) => PatchAsync(uid, id, j =>
    {
        j.Paid = false; j.PaidAt = null; j.Discount = 0; j.PayMethod = ""; j.PayNote = ""; // คงค่ายาไว้ให้แก้ต่อได้
        // คงเลขใบเสร็จเดิมไว้ ถ้ารับเงินใหม่จะใช้เลขเดิม
    });

    public Task<Job> SetResultAsync(string uid, string id, ResultInput r) => PatchAsync(uid, id, j =>
    {
        if (j.Service != "spray") throw new BadInputException("บันทึกผลได้เฉพาะงานฉีดพ่น");
        if (j.Status != "done") throw new BadInputException("ต้องบินเสร็จก่อนบันทึกผล");
        j.Result = new SprayResult
        {
            Rating = r.Rating, Date = Thai.Ymd(Thai.Parse(r.Date)), Note = r.Note.Trim(), Photos = r.Photos.Take(3).ToList()
        };
    });

    /// <summary>
    /// ประวัติงานของลูกค้า (ค้นจากชื่อ และ/หรือ เบอร์โทร) ใหม่สุดก่อน ไม่รวมคิวที่ยกเลิก
    /// ใช้แสดงในหน้าจดคิว: เคยฉีดยาอะไร ได้ผลแค่ไหน
    /// </summary>
    public async Task<List<Job>> HistoryAsync(string uid, string? farmer, string? phone, string? excludeId, int limit = 20)
    {
        var found = new Dictionary<string, Job>();
        async Task Add(Query q)
        {
            foreach (var d in (await q.Limit(200).GetSnapshotAsync()).Documents)
            {
                var j = d.ConvertTo<Job>();
                if (j.Id != null) found[j.Id] = j;
            }
        }
        if (!string.IsNullOrWhiteSpace(farmer)) await Add(db.Jobs(uid).WhereEqualTo("Farmer", farmer.Trim()));
        if (!string.IsNullOrWhiteSpace(phone)) await Add(db.Jobs(uid).WhereEqualTo("Phone", phone.Trim()));
        return found.Values
            .Where(j => j.Id != excludeId && j.Status != "cancel")
            .OrderByDescending(j => j.Date).ThenByDescending(j => j.Time)
            .Take(Math.Clamp(limit, 1, 50)).ToList();
    }

    /// <summary>ชื่อยาที่เคยใช้ สำหรับเติมอัตโนมัติ</summary>
    public async Task<List<string>> ChemNamesAsync(string uid)
    {
        var snap = await db.Jobs(uid).WhereEqualTo("Service", "spray").Limit(500).GetSnapshotAsync();
        return snap.Documents.Select(d => d.ConvertTo<Job>())
            .SelectMany(j => j.Chems.Select(c => c.Name))
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .GroupBy(n => n).OrderByDescending(g => g.Count()).Select(g => g.Key).ToList();
    }

    public async Task<List<CalendarDay>> MonthAsync(string uid, int year, int month)
    {
        var first = new DateOnly(year, month, 1);
        var last = first.AddMonths(1).AddDays(-1);
        var jobs = await ListAsync(uid, Thai.Ymd(first), Thai.Ymd(last));
        var s = await settings.GetAsync(uid);
        var list = new List<CalendarDay>();
        for (var d = first; d <= last; d = d.AddDays(1))
        {
            var key = Thai.Ymd(d);
            var js = jobs.Where(j => j.Date == key && j.Status != "cancel").ToList();
            list.Add(new CalendarDay(key, js.Count, js.Sum(j => j.Rai), s.ClosedDays.Contains(key)));
        }
        return list;
    }
}
