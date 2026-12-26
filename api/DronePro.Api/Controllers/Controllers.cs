using DronePro.Api.Infrastructure;
using DronePro.Api.Models;
using DronePro.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DronePro.Api.Controllers;

[ApiController, Authorize, Route("api/jobs")]
public class JobsController(JobService jobs, SettingsService settings, PdfService pdf) : ControllerBase
{
    /// <summary>คิวงานในช่วงวันที่ (yyyy-MM-dd) ถ้าไม่ระบุ = วันนี้</summary>
    [HttpGet]
    public Task<List<Job>> GetList([FromQuery] string? from, [FromQuery] string? to)
    {
        var today = Thai.Ymd(Thai.Today());
        return jobs.ListAsync(User.Uid(), from ?? today, to ?? from ?? today);
    }

    [HttpGet("{id}")] public Task<Job> Get(string id) => jobs.GetAsync(User.Uid(), id);
    [HttpPost] public Task<JobSaveResult> Create(JobInput input) => jobs.CreateAsync(User.Uid(), input);
    [HttpPut("{id}")] public Task<JobSaveResult> Update(string id, JobInput input) => jobs.UpdateAsync(User.Uid(), id, input);

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id) { await jobs.DeleteAsync(User.Uid(), id); return NoContent(); }

    [HttpPut("{id}/checks")] public Task<Job> Checks(string id, ChecksInput input) => jobs.SetChecksAsync(User.Uid(), id, input.Checks);
    [HttpPost("{id}/complete")] public Task<Job> Complete(string id) => jobs.CompleteAsync(User.Uid(), id);
    [HttpPost("{id}/cancel")] public Task<Job> Cancel(string id) => jobs.CancelAsync(User.Uid(), id);
    [HttpPost("{id}/reopen")] public Task<Job> Reopen(string id) => jobs.ReopenAsync(User.Uid(), id);

    /// <summary>รับเงิน + ส่วนลด (ออกเลขใบเสร็จอัตโนมัติเมื่อรับเงินแล้ว)</summary>
    [HttpPost("{id}/payment")] public Task<Job> Pay(string id, PaymentInput input) => jobs.PayAsync(User.Uid(), id, input);
    [HttpDelete("{id}/payment")] public Task<Job> UndoPay(string id) => jobs.UndoPayAsync(User.Uid(), id);

    [HttpPut("{id}/result")] public Task<Job> Result(string id, ResultInput input) => jobs.SetResultAsync(User.Uid(), id, input);

    /// <summary>ใบเสร็จ: format = pdf | png | text</summary>
    [HttpGet("{id}/receipt")]
    public async Task<IActionResult> Receipt(string id, [FromQuery] string format = "pdf")
    {
        var uid = User.Uid();
        var job = await jobs.GetAsync(uid, id);
        if (job.Status != "done") throw new BadInputException("ออกใบเสร็จได้เฉพาะงานที่บินเสร็จ");
        var s = await settings.GetAsync(uid);
        var name = $"receipt-{job.ReceiptNo ?? job.Id}";
        return format switch
        {
            "png" => File(pdf.ReceiptPng(job, s), "image/png", name + ".png"),
            "text" => Content(PdfService.ReceiptText(job, s), "text/plain; charset=utf-8"),
            _ => File(pdf.ReceiptPdf(job, s), "application/pdf", name + ".pdf")
        };
    }

    [HttpGet("chem-names")] public Task<List<string>> ChemNames() => jobs.ChemNamesAsync(User.Uid());

    /// <summary>ประวัติงานของลูกค้า: ?farmer=ชื่อ&amp;phone=เบอร์&amp;excludeId=คิวที่กำลังแก้</summary>
    [HttpGet("history")]
    public Task<List<Job>> History([FromQuery] string? farmer, [FromQuery] string? phone, [FromQuery] string? excludeId) =>
        jobs.HistoryAsync(User.Uid(), farmer, phone, excludeId);
}

[ApiController, Authorize, Route("api/calendar")]
public class CalendarController(JobService jobs, SettingsService settings) : ControllerBase
{
    /// <summary>สรุปจำนวนคิว/ไร่ต่อวัน ของเดือน (month = yyyy-MM)</summary>
    [HttpGet("{month}")]
    public Task<List<CalendarDay>> Month(string month)
    {
        var d = Thai.Parse(month + "-01");
        return jobs.MonthAsync(User.Uid(), d.Year, d.Month);
    }

    [HttpPut("closed/{date}")] public Task<List<string>> Close(string date) => settings.SetClosedAsync(User.Uid(), date, true);
    [HttpDelete("closed/{date}")] public Task<List<string>> Open(string date) => settings.SetClosedAsync(User.Uid(), date, false);
}

[ApiController, Authorize, Route("api/expenses")]
public class ExpensesController(ExpenseService expenses) : ControllerBase
{
    [HttpGet] public Task<List<Expense>> GetList([FromQuery] string from, [FromQuery] string to) => expenses.ListAsync(User.Uid(), from, to);
    [HttpPost] public Task<Expense> Create(ExpenseInput input) => expenses.CreateAsync(User.Uid(), input);

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id) { await expenses.DeleteAsync(User.Uid(), id); return NoContent(); }
}

[ApiController, Authorize, Route("api/settings")]
public class SettingsController(SettingsService settings) : ControllerBase
{
    [HttpGet] public Task<BusinessSettings> Get() => settings.GetAsync(User.Uid());
    [HttpPut] public Task<BusinessSettings> Put(SettingsInput input) => settings.UpdateAsync(User.Uid(), input);

    /// <summary>ค่าคงที่ที่แอปใช้แสดงผล (ประเภทงาน ประเภทยา หมวดรายจ่าย ฯลฯ)</summary>
    [HttpGet("catalog"), AllowAnonymous]
    public object Catalog_() => new
    {
        services = Catalog.Services, chemTypes = Catalog.ChemTypes, ratings = Catalog.Ratings,
        expenseCats = Catalog.ExpenseCats, payMethods = Catalog.PayMethods, preflightChecks = Catalog.PreflightChecks
    };
}

[ApiController, Authorize, Route("api/reports")]
public class ReportsController(ReportService reports, SettingsService settings, PdfService pdf) : ControllerBase
{
    private static readonly Dictionary<string, string> Names = new() { ["week"] = "สัปดาห์", ["month"] = "เดือน", ["year"] = "ปี" };

    /// <summary>period = week | month | year, date = วันใดก็ได้ในช่วงนั้น</summary>
    [HttpGet]
    public Task<Report> Get([FromQuery] string period = "month", [FromQuery] string? date = null) =>
        reports.BuildAsync(User.Uid(), period, date ?? Thai.Ymd(Thai.Today()));

    [HttpGet("pdf")]
    public async Task<IActionResult> Pdf([FromQuery] string period = "month", [FromQuery] string? date = null)
    {
        var uid = User.Uid();
        var r = await reports.BuildAsync(uid, period, date ?? Thai.Ymd(Thai.Today()));
        var s = await settings.GetAsync(uid);
        return File(pdf.ReportPdf(r, s, Names[period]), "application/pdf", $"report-{period}-{r.From}.pdf");
    }
}
