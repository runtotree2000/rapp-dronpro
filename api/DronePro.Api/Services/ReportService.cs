using DronePro.Api.Infrastructure;
using DronePro.Api.Models;

namespace DronePro.Api.Services;

/// <summary>
/// รายงานรายสัปดาห์ (จันทร์–อาทิตย์) / รายเดือน (แบ่งช่วงละ 7 วัน) / รายปี (แบ่งรายเดือน)
/// รายรับนับเฉพาะงานที่บินเสร็จ ตามวันที่บิน และใช้ยอดหลังหักส่วนลด
/// ค่าผู้ช่วยนักบินของงานที่บินเสร็จนับเป็นรายจ่ายอัตโนมัติ
/// </summary>
public class ReportService(JobService jobs, ExpenseService expenses)
{
    public async Task<Report> BuildAsync(string uid, string period, string date)
    {
        var anchor = Thai.Parse(date);
        var (from, to, title, buckets) = Range(period, anchor);
        var allJobs = await jobs.ListAsync(uid, Thai.Ymd(from), Thai.Ymd(to));
        var allExp = await expenses.ListAsync(uid, Thai.Ymd(from), Thai.Ymd(to));
        var done = allJobs.Where(j => j.Status == "done").ToList();

        Totals Sum(DateOnly a, DateOnly b)
        {
            string fa = Thai.Ymd(a), fb = Thai.Ymd(b);
            var js = done.Where(j => string.CompareOrdinal(j.Date, fa) >= 0 && string.CompareOrdinal(j.Date, fb) <= 0).ToList();
            var es = allExp.Where(e => string.CompareOrdinal(e.Date, fa) >= 0 && string.CompareOrdinal(e.Date, fb) <= 0).ToList();
            double recv = js.Where(j => j.Paid).Sum(j => j.Net), owed = js.Where(j => !j.Paid).Sum(j => j.Net);
            double assist = js.Sum(j => j.AssistPay), other = es.Sum(e => e.Amount);
            return new Totals(js.Count, js.Sum(j => j.Rai), recv, owed, js.Sum(j => j.Discount),
                assist, other, assist + other, recv - assist - other, js.Sum(j => j.ChemFee));
        }

        var bucketList = buckets.Select(b => new Bucket(b.label, Thai.Ymd(b.from), Thai.Ymd(b.to), Sum(b.from, b.to))).ToList();

        var byService = Catalog.Services.Select(kv =>
        {
            var js = done.Where(j => j.Service == kv.Key).ToList();
            return new ServiceLine(kv.Key, kv.Value, js.Sum(j => j.Rai), js.Sum(j => j.Net));
        }).ToList();

        // งานที่ผสมยาหลายประเภท นับให้ทุกประเภทที่ใช้
        var sprays = done.Where(j => j.Service == "spray").ToList();
        var byChem = Catalog.ChemTypes.Select(kv =>
        {
            var js = sprays.Where(j => j.Chems.Any(c => c.Type == kv.Key)).ToList();
            var products = js
                .SelectMany(j => j.Chems.Where(c => c.Type == kv.Key).Select(c => (name: string.IsNullOrWhiteSpace(c.Name) ? "ไม่ระบุชื่อ" : c.Name, job: j)))
                .GroupBy(x => x.name)
                .Select(g => new ProductLine(g.Key, g.Count(), g.Sum(x => x.job.Rai),
                    g.Count(x => x.job.Result != null), g.Count(x => x.job.Result?.Rating == "good")))
                .OrderByDescending(p => p.Rai).ToList();
            return new ChemLine(kv.Key, kv.Value, js.Count, js.Sum(j => j.Rai), js.Sum(j => j.Net),
                js.Count(j => j.Result?.Rating == "good"), js.Count(j => j.Result?.Rating == "mid"),
                js.Count(j => j.Result?.Rating == "bad"), js.Count(j => j.Result == null), products);
        }).Where(c => c.Jobs > 0).ToList();

        var totals = Sum(from, to);
        var byCategory = Catalog.ExpenseCats.Select(cat =>
            new CategoryLine(cat, allExp.Where(e => e.Cat == cat).Sum(e => e.Amount) + (cat == Catalog.AssistCat ? totals.AssistPay : 0)))
            .Where(c => c.Amount > 0).OrderByDescending(c => c.Amount).ToList();

        var byAssistant = done.Where(j => j.Assistant.Length > 0).GroupBy(j => j.Assistant)
            .Select(g => new AssistantLine(g.Key, g.Count(), g.Sum(j => j.Rai), g.Sum(j => j.AssistPay)))
            .OrderByDescending(a => a.Pay).ToList();

        return new Report(period, title, Thai.Ymd(from), Thai.Ymd(to), totals, bucketList, byService, byChem, byCategory, byAssistant);
    }

    private static (DateOnly from, DateOnly to, string title, List<(string label, DateOnly from, DateOnly to)> buckets)
        Range(string period, DateOnly d)
    {
        switch (period)
        {
            case "week":
            {
                var start = d.AddDays(-(((int)d.DayOfWeek + 6) % 7)); // จันทร์
                var end = start.AddDays(6);
                var b = Enumerable.Range(0, 7).Select(i => start.AddDays(i))
                    .Select(x => ($"{Thai.Wd[(int)x.DayOfWeek]} {x.Day}", x, x)).ToList();
                var title = $"{start.Day} {Thai.MonShort[start.Month - 1]} – {end.Day} {Thai.MonShort[end.Month - 1]} {Thai.Be(end.Year)}";
                return (start, end, title, b);
            }
            case "month":
            {
                var start = new DateOnly(d.Year, d.Month, 1);
                var dim = DateTime.DaysInMonth(d.Year, d.Month);
                var b = new List<(string, DateOnly, DateOnly)>();
                for (int a = 1; a <= dim; a += 7)
                {
                    int e = Math.Min(dim, a + 6);
                    b.Add(($"{a}–{e}", new DateOnly(d.Year, d.Month, a), new DateOnly(d.Year, d.Month, e)));
                }
                return (start, new DateOnly(d.Year, d.Month, dim), $"{Thai.MonFull[d.Month - 1]} {Thai.Be(d.Year)}", b);
            }
            case "year":
            {
                var b = Enumerable.Range(1, 12).Select(m =>
                    (Thai.MonShort[m - 1], new DateOnly(d.Year, m, 1), new DateOnly(d.Year, m, DateTime.DaysInMonth(d.Year, m)))).ToList();
                return (new DateOnly(d.Year, 1, 1), new DateOnly(d.Year, 12, 31), $"ปี {Thai.Be(d.Year)}", b);
            }
            default:
                throw new BadInputException("period ต้องเป็น week, month หรือ year");
        }
    }
}
