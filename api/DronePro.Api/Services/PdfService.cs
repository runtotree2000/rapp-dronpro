using DronePro.Api.Infrastructure;
using DronePro.Api.Models;
using QuestPDF.Drawing;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace DronePro.Api.Services;

/// <summary>สร้างใบเสร็จ (PDF/PNG) และรายงาน (PDF A4) ด้วย QuestPDF</summary>
public class PdfService
{
    private const string Font = "Sarabun";
    private static readonly string Green = "#1F7A4A";
    private static readonly string Grey = "#666677";

    /// <summary>เรียกครั้งเดียวตอนเริ่มระบบ: ลงทะเบียนฟอนต์ไทยจากโฟลเดอร์ Fonts</summary>
    public static void Init(string contentRoot, ILogger log)
    {
        QuestPDF.Settings.License = LicenseType.Community;
        var dir = Path.Combine(contentRoot, "Fonts");
        var files = Directory.Exists(dir) ? Directory.GetFiles(dir, "*.ttf") : Array.Empty<string>();
        foreach (var f in files)
        {
            using var s = File.OpenRead(f);
            FontManager.RegisterFont(s);
        }
        if (files.Length == 0)
            log.LogWarning("ไม่พบฟอนต์ใน {Dir} ใบเสร็จภาษาไทยจะแสดงผลไม่ถูกต้อง ดู Fonts/README.md", dir);
    }

    // ---------------- ใบเสร็จ ----------------

    private static Document ReceiptDoc(Job j, BusinessSettings s) => Document.Create(c => c.Page(p =>
    {
        p.ContinuousSize(PageSizes.A5.Width);
        p.Margin(24);
        p.PageColor(Colors.White);
        p.DefaultTextStyle(x => x.FontFamily(Font).FontSize(11));

        p.Content().Column(col =>
        {
            col.Spacing(4);
            col.Item().AlignCenter().Text(s.BizName).FontSize(16).Bold();
            if (s.BizAddr.Length > 0) col.Item().AlignCenter().Text(s.BizAddr);
            var contact = string.Join(" · ", new[]
            {
                s.BizPhone.Length > 0 ? "โทร " + s.BizPhone : "",
                s.TaxId.Length > 0 ? "เลขผู้เสียภาษี " + s.TaxId : ""
            }.Where(x => x.Length > 0));
            if (contact.Length > 0) col.Item().AlignCenter().Text(contact);
            col.Item().PaddingVertical(6).LineHorizontal(1).LineColor(Colors.Grey.Lighten2);

            col.Item().Row(r =>
            {
                r.RelativeItem().Text(j.Paid ? "ใบเสร็จรับเงิน" : "ใบแจ้งยอดชำระ").FontSize(16).Bold().FontColor(Green);
                r.AutoItem().Border(1.5f).BorderColor(j.Paid ? Green : "#D35400").PaddingHorizontal(8).PaddingVertical(2)
                    .Text(j.Paid ? "ชำระแล้ว" : "ค้างชำระ").Bold().FontColor(j.Paid ? Green : "#D35400");
            });
            col.Item().Row(r =>
            {
                r.RelativeItem().Text($"เลขที่ {j.ReceiptNo ?? "-"}");
                r.RelativeItem().AlignRight().Text($"วันที่ {Thai.Date(j.PaidAt ?? j.Date)}");
            });
            col.Item().PaddingTop(4).Text(t =>
            {
                t.Span("ลูกค้า ").Bold(); t.Span(j.Farmer);
                if (j.Phone.Length > 0) t.Span(" · โทร " + j.Phone);
            });
            if (j.Loc.Length > 0 || j.Lat != null)
                col.Item().Text(t =>
                {
                    t.Span("แปลง ").Bold();
                    t.Span(j.Loc + (j.Lat != null ? $" ({j.Lat:0.#####}, {j.Lng:0.#####})" : ""));
                });

            col.Item().PaddingTop(8).Table(t =>
            {
                t.ColumnsDefinition(cd => { cd.RelativeColumn(5); cd.RelativeColumn(2); cd.RelativeColumn(2); cd.RelativeColumn(2); });
                t.Header(h =>
                {
                    foreach (var (txt, right) in new[] { ("รายการ", false), ("จำนวน", true), ("ราคา/ไร่", true), ("รวม", true) })
                    {
                        var cell = h.Cell().BorderBottom(1).BorderColor(Colors.Grey.Lighten1).PaddingVertical(4);
                        (right ? cell.AlignRight() : cell).Text(txt).Bold();
                    }
                });
                t.Cell().PaddingVertical(4).Column(cc =>
                {
                    cc.Item().Text($"บริการ{Catalog.Services[j.Service]}ด้วยโดรน");
                    cc.Item().Text($"บินวันที่ {Thai.Date(j.Date)}").FontSize(9).FontColor(Grey);
                    if (j.Chems.Count > 0)
                        cc.Item().Text("ยาที่ใช้: " + string.Join(", ", j.Chems.Select(ch =>
                            (ch.Name.Length > 0 ? ch.Name : Catalog.ChemTypes[ch.Type]) + (ch.Dose.Length > 0 ? $" ({ch.Dose})" : ""))))
                            .FontSize(9).FontColor(Grey);
                });
                t.Cell().PaddingVertical(4).AlignRight().Text($"{Thai.Money(j.Rai)} ไร่");
                t.Cell().PaddingVertical(4).AlignRight().Text(Thai.Money(j.Rate));
                t.Cell().PaddingVertical(4).AlignRight().Text(Thai.Money(j.Gross));

                // ค่ายาแยกรายการ
                foreach (var c in j.ChemItems)
                {
                    t.Cell().PaddingVertical(3).Text("ค่ายา " + (c.Name.Length > 0 ? c.Name : "")).FontSize(10);
                    t.Cell(); t.Cell();
                    t.Cell().PaddingVertical(3).AlignRight().Text(Thai.Money(c.Amount)).FontSize(10);
                }
            });

            if (j.ChemFee > 0)
            {
                col.Item().Row(r => { r.RelativeItem().Text("ค่าบริการ"); r.AutoItem().Text($"{Thai.Money(j.Gross)} บาท"); });
                col.Item().Row(r => { r.RelativeItem().Text("ค่ายา"); r.AutoItem().Text($"{Thai.Money(j.ChemFee)} บาท"); });
            }
            col.Item().Row(r => { r.RelativeItem().Text("รวมเป็นเงิน").Bold(); r.AutoItem().Text($"{Thai.Money(j.Total)} บาท").Bold(); });
            if (j.Discount > 0)
                col.Item().Row(r =>
                {
                    r.RelativeItem().Text("ส่วนลด" + (j.PayNote.Length > 0 ? $" ({j.PayNote})" : "")).FontColor("#C0392B");
                    r.AutoItem().Text($"−{Thai.Money(j.Discount)} บาท").FontColor("#C0392B");
                });
            col.Item().BorderTop(2).PaddingTop(4).Row(r =>
            {
                r.RelativeItem().Text(j.Paid ? "ยอดชำระสุทธิ" : "ยอดที่ต้องชำระ").FontSize(15).Bold();
                r.AutoItem().Text($"{Thai.Money(j.Net)} บาท").FontSize(15).Bold();
            });
            col.Item().Background("#EEF6F1").Padding(6).AlignCenter().Text($"({Thai.BahtText(j.Net)})");

            if (j.Paid) col.Item().Text($"ชำระโดย {j.PayMethod}");
            else if (s.PromptPay.Length > 0) col.Item().Text($"โอนชำระได้ที่ พร้อมเพย์ {s.PromptPay} ({s.BizName})");

            col.Item().PaddingTop(28).Row(r =>
            {
                r.RelativeItem().PaddingRight(20).BorderTop(0.5f).PaddingTop(3).AlignCenter().Text("ผู้รับบริการ").FontSize(9).FontColor(Grey);
                r.RelativeItem().PaddingLeft(20).BorderTop(0.5f).PaddingTop(3).AlignCenter().Text(j.Paid ? "ผู้รับเงิน" : "ผู้ให้บริการ").FontSize(9).FontColor(Grey);
            });
            col.Item().PaddingTop(10).AlignCenter().Text("ขอบคุณที่ใช้บริการ").FontSize(9).FontColor(Grey);
        });
    }));

    public byte[] ReceiptPdf(Job j, BusinessSettings s) => ReceiptDoc(j, s).GeneratePdf();

    public byte[] ReceiptPng(Job j, BusinessSettings s) =>
        ReceiptDoc(j, s).GenerateImages(new ImageGenerationSettings { ImageFormat = ImageFormat.Png, RasterDpi = 220 }).First();

    public static string ReceiptText(Job j, BusinessSettings s) => string.Join("\n", new[]
    {
        $"{(j.Paid ? "ใบเสร็จรับเงิน" : "ใบแจ้งยอดชำระ")} เลขที่ {j.ReceiptNo ?? "-"}",
        s.BizName,
        $"ลูกค้า: {j.Farmer}",
        $"{Catalog.Services[j.Service]} {Thai.Money(j.Rai)} ไร่ × {Thai.Money(j.Rate)} = {Thai.Money(j.Gross)} บาท (บินวันที่ {Thai.Date(j.Date)})",
        j.ChemFee > 0 ? "ค่ายา: " + string.Join(", ", j.ChemItems.Select(c => $"{(c.Name.Length > 0 ? c.Name : "ยา")} {Thai.Money(c.Amount)}")) + $" = {Thai.Money(j.ChemFee)} บาท" : null,
        j.ChemFee > 0 ? $"รวม {Thai.Money(j.Total)} บาท" : null,
        j.Discount > 0 ? $"ส่วนลด {Thai.Money(j.Discount)} บาท" : null,
        $"{(j.Paid ? "ชำระสุทธิ" : "ยอดที่ต้องชำระ")} {Thai.Money(j.Net)} บาท ({Thai.BahtText(j.Net)})",
        j.Paid ? $"ชำระโดย {j.PayMethod} วันที่ {Thai.Date(j.PaidAt ?? j.Date)}"
               : s.PromptPay.Length > 0 ? $"โอนได้ที่ พร้อมเพย์ {s.PromptPay}" : null,
        "ขอบคุณที่ใช้บริการครับ"
    }.Where(x => x != null));

    // ---------------- รายงาน ----------------

    public byte[] ReportPdf(Report r, BusinessSettings s, string periodName) => Document.Create(c => c.Page(p =>
    {
        p.Size(PageSizes.A4);
        p.Margin(32);
        p.DefaultTextStyle(x => x.FontFamily(Font).FontSize(10));

        p.Header().PaddingBottom(8).BorderBottom(2).BorderColor(Green).Row(row =>
        {
            row.RelativeItem().Column(cc =>
            {
                cc.Item().Text(s.BizName + (s.BizPhone.Length > 0 ? " · โทร " + s.BizPhone : "")).FontColor(Grey);
                cc.Item().Text($"รายงานรายรับ-รายจ่ายราย{periodName}").FontSize(17).Bold();
                cc.Item().Text(r.Title).FontSize(12);
            });
            row.AutoItem().AlignRight().AlignBottom().Column(cc =>
            {
                cc.Item().AlignRight().Text($"ช่วงข้อมูล {Thai.Date(r.From)} – {Thai.Date(r.To)}").FontSize(8).FontColor(Grey);
                cc.Item().AlignRight().Text($"พิมพ์เมื่อ {Thai.Date(Thai.Ymd(Thai.Today()))}").FontSize(8).FontColor(Grey);
            });
        });

        p.Content().PaddingTop(10).Column(col =>
        {
            col.Spacing(6);
            var T = r.Totals;
            col.Item().Table(t =>
            {
                t.ColumnsDefinition(cd => { cd.RelativeColumn(); cd.RelativeColumn(); cd.RelativeColumn(); });
                void Kpi(string label, string value, string color) =>
                    t.Cell().Padding(3).Border(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(6).Column(k =>
                    {
                        k.Item().Text(label).FontColor(Grey);
                        k.Item().Text(value).FontSize(14).Bold().FontColor(color);
                    });
                Kpi("รับเงินแล้ว", $"{Thai.Money(T.Received)} ฿", Green);
                Kpi("รายจ่ายรวม", $"{Thai.Money(T.Expense)} ฿", "#C0392B");
                Kpi("กำไรสุทธิ", $"{Thai.Money(T.Profit)} ฿", T.Profit >= 0 ? Green : "#C0392B");
                Kpi("ค้างรับ", $"{Thai.Money(T.Owed)} ฿", "#D35400");
                Kpi("ส่วนลดที่ให้", $"{Thai.Money(T.Discount)} ฿", "#333333");
                Kpi("งานที่บินเสร็จ", $"{T.Jobs} งาน · {Thai.Money(T.Rai)} ไร่", "#333333");
                Kpi("ค่ายาที่เก็บจากลูกค้า", $"{Thai.Money(T.ChemFee)} ฿", "#333333");
            });

            Section(col, "สรุปตามช่วงเวลา");
            col.Item().Table(t =>
            {
                t.ColumnsDefinition(cd => { cd.RelativeColumn(2); for (int i = 0; i < 6; i++) cd.RelativeColumn(); });
                Head(t, "ช่วง", "งาน", "ไร่", "รับแล้ว", "ค้างรับ", "รายจ่าย", "กำไร");
                foreach (var b in r.Buckets)
                    Row(t, false, b.Label, b.Totals.Jobs.ToString(), Thai.Money(b.Totals.Rai), Thai.Money(b.Totals.Received),
                        Thai.Money(b.Totals.Owed), Thai.Money(b.Totals.Expense), Thai.Money(b.Totals.Profit));
                Row(t, true, "รวม", T.Jobs.ToString(), Thai.Money(T.Rai), Thai.Money(T.Received), Thai.Money(T.Owed),
                    Thai.Money(T.Expense), Thai.Money(T.Profit));
            });

            Section(col, "รายได้ตามประเภทงาน (รวมค่ายา หลังหักส่วนลด)");
            col.Item().Table(t =>
            {
                t.ColumnsDefinition(cd => { cd.RelativeColumn(3); cd.RelativeColumn(); cd.RelativeColumn(); });
                Head(t, "ประเภทงาน", "ไร่", "รายได้ (บาท)");
                foreach (var x in r.ByService) Row(t, false, x.Name, Thai.Money(x.Rai), Thai.Money(x.Amount));
            });

            Section(col, "สรุปตามประเภทยา (งานฉีดพ่น)");
            if (r.ByChem.Count == 0) col.Item().Text("ไม่มีงานฉีดพ่นที่ระบุยาในช่วงนี้").FontColor(Grey);
            else
            {
                col.Item().Table(t =>
                {
                    t.ColumnsDefinition(cd => { cd.RelativeColumn(3); for (int i = 0; i < 7; i++) cd.RelativeColumn(); });
                    Head(t, "ประเภทยา / ชื่อยา", "งาน", "ไร่", "ได้ผลดี", "พอใช้", "ไม่ได้ผล", "ยังไม่บันทึก", "% ดี");
                    foreach (var x in r.ByChem)
                    {
                        Row(t, true, x.Name, x.Jobs.ToString(), Thai.Money(x.Rai), x.Good.ToString(), x.Mid.ToString(),
                            x.Bad.ToString(), x.NotRated.ToString(), x.GoodPercent is int g ? $"{g}%" : "–");
                        foreach (var pr in x.Products)
                            Row(t, false, "   " + pr.Name, pr.Jobs.ToString(), Thai.Money(pr.Rai),
                                pr.Rated > 0 ? $"{pr.Good}/{pr.Rated}" : "–", "", "", "", pr.Rated > 0 ? $"{Math.Round(100.0 * pr.Good / pr.Rated)}%" : "–");
                    }
                });
                col.Item().Text("งานที่ผสมยาหลายประเภทนับในทุกประเภทที่ใช้").FontSize(8).FontColor(Grey);
            }

            Section(col, "รายจ่ายตามหมวด");
            col.Item().Table(t =>
            {
                t.ColumnsDefinition(cd => { cd.RelativeColumn(3); cd.RelativeColumn(); cd.RelativeColumn(); });
                Head(t, "หมวด", "บาท", "สัดส่วน");
                foreach (var x in r.ByCategory)
                    Row(t, false, x.Cat, Thai.Money(x.Amount), T.Expense > 0 ? $"{Math.Round(100 * x.Amount / T.Expense)}%" : "0%");
                Row(t, true, "รวม", Thai.Money(T.Expense), "100%");
            });

            if (r.ByAssistant.Count > 0)
            {
                Section(col, "ค่าจ้างผู้ช่วยนักบิน รายคน");
                col.Item().Table(t =>
                {
                    t.ColumnsDefinition(cd => { cd.RelativeColumn(3); cd.RelativeColumn(); cd.RelativeColumn(); cd.RelativeColumn(); });
                    Head(t, "ผู้ช่วย", "งาน", "ไร่", "ค่าจ้าง (บาท)");
                    foreach (var a in r.ByAssistant) Row(t, false, a.Name, a.Jobs.ToString(), Thai.Money(a.Rai), Thai.Money(a.Pay));
                });
            }
        });

        p.Footer().AlignCenter().Text(t =>
        {
            t.DefaultTextStyle(x => x.FontSize(8).FontColor(Grey));
            t.Span("รายรับนับเฉพาะงานที่บินเสร็จ คิดตามวันที่บิน · หน้า ");
            t.CurrentPageNumber(); t.Span(" / "); t.TotalPages();
        });
    })).GeneratePdf();

    private static void Section(ColumnDescriptor col, string title) =>
        col.Item().PaddingTop(10).BorderBottom(1.5f).BorderColor(Green).PaddingBottom(2)
            .Text(title).FontSize(12).Bold().FontColor(Green);

    private static void Head(TableDescriptor t, params string[] cols) => t.Header(h =>
    {
        for (int i = 0; i < cols.Length; i++)
        {
            var c = h.Cell().Background("#EEF6F1").Padding(4);
            (i == 0 ? c : c.AlignRight()).Text(cols[i]).Bold();
        }
    });

    private static void Row(TableDescriptor t, bool strong, params string[] cols)
    {
        for (int i = 0; i < cols.Length; i++)
        {
            var c = t.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).PaddingVertical(3).PaddingHorizontal(4);
            if (strong) c = c.Background("#F6FAF8");
            var text = (i == 0 ? c : c.AlignRight()).Text(cols[i]);
            if (strong) text.Bold();
        }
    }
}
