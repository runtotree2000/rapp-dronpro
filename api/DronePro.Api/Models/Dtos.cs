using System.ComponentModel.DataAnnotations;

namespace DronePro.Api.Models;

public class JobInput
{
    [Required, RegularExpression(@"^\d{4}-\d{2}-\d{2}$")] public string Date { get; set; } = "";
    [Required, RegularExpression(@"^\d{2}:\d{2}$")] public string Time { get; set; } = "07:00";
    [Required, StringLength(120, MinimumLength = 1)] public string Farmer { get; set; } = "";
    [StringLength(40)] public string Phone { get; set; } = "";
    [StringLength(200)] public string Loc { get; set; } = "";
    [Range(-90, 90)] public double? Lat { get; set; }
    [Range(-180, 180)] public double? Lng { get; set; }
    [Required, RegularExpression("^(spray|fert|seed)$")] public string Service { get; set; } = "spray";
    [Range(0.01, 100000)] public double Rai { get; set; }
    /// <summary>ไม่ส่งมา = ใช้ราคาตั้งต้นของบริการนั้น</summary>
    [Range(0, 100000)] public double? Rate { get; set; }
    [StringLength(80)] public string Assistant { get; set; } = "";
    /// <summary>ไม่ส่งมา = คิดตามไร่ × ค่าผู้ช่วยต่อไร่</summary>
    [Range(0, 1000000)] public double? AssistPay { get; set; }
    [StringLength(500)] public string Note { get; set; } = "";
    public List<Chem> Chems { get; set; } = new();
    [MaxLength(3)] public List<string> Photos { get; set; } = new();
}

public record JobSaveResult(Job Job, List<string> Warnings);

public class ChecksInput
{
    public List<int> Checks { get; set; } = new();
}

public class PaymentInput
{
    /// <summary>baht | pct</summary>
    [RegularExpression("^(baht|pct)$")] public string DiscountType { get; set; } = "baht";
    [Range(0, 1000000)] public double DiscountValue { get; set; }
    [Required] public string Method { get; set; } = "เงินสด";
    [StringLength(200)] public string Note { get; set; } = "";
    /// <summary>ค่ายาแยกรายการ (ว่างได้ ถ้าลูกค้าเตรียมยาเอง) — ส่วนลดแบบ % คิดจากค่าบริการ + ค่ายา</summary>
    [MaxLength(20)] public List<ChemCharge> ChemItems { get; set; } = new();
}

public class ResultInput
{
    [Required, RegularExpression("^(good|mid|bad)$")] public string Rating { get; set; } = "good";
    [Required, RegularExpression(@"^\d{4}-\d{2}-\d{2}$")] public string Date { get; set; } = "";
    [StringLength(1000)] public string Note { get; set; } = "";
    [MaxLength(3)] public List<string> Photos { get; set; } = new();
}

public class ExpenseInput
{
    [Required, RegularExpression(@"^\d{4}-\d{2}-\d{2}$")] public string Date { get; set; } = "";
    [Required] public string Cat { get; set; } = "";
    [Range(0.01, 10000000)] public double Amount { get; set; }
    [StringLength(300)] public string Note { get; set; } = "";
}

public class SettingsInput
{
    [Required, StringLength(120)] public string BizName { get; set; } = "";
    [StringLength(40)] public string BizPhone { get; set; } = "";
    [StringLength(300)] public string BizAddr { get; set; } = "";
    [StringLength(20)] public string TaxId { get; set; } = "";
    [StringLength(40)] public string PromptPay { get; set; } = "";
    public Dictionary<string, double> Rates { get; set; } = new();
    [Range(1, 100000)] public double MaxRai { get; set; } = 300;
    [Range(0, 10000)] public double AssistRate { get; set; } = 5;
    public List<string> Assistants { get; set; } = new();
}

public record CalendarDay(string Date, int Jobs, double Rai, bool Closed);

// ---------- รายงาน ----------
public record Totals(int Jobs, double Rai, double Received, double Owed, double Discount,
    double AssistPay, double OtherExpense, double Expense, double Profit, double ChemFee);

public record Bucket(string Label, string From, string To, Totals Totals);
public record ServiceLine(string Key, string Name, double Rai, double Amount);
public record ProductLine(string Name, int Jobs, double Rai, int Rated, int Good);
public record ChemLine(string Key, string Name, int Jobs, double Rai, double Amount,
    int Good, int Mid, int Bad, int NotRated, List<ProductLine> Products)
{
    public int? GoodPercent => Good + Mid + Bad == 0 ? null : (int)Math.Round(100.0 * Good / (Good + Mid + Bad));
}
public record CategoryLine(string Cat, double Amount);
public record AssistantLine(string Name, int Jobs, double Rai, double Pay);

public record Report(string Period, string Title, string From, string To, Totals Totals,
    List<Bucket> Buckets, List<ServiceLine> ByService, List<ChemLine> ByChem,
    List<CategoryLine> ByCategory, List<AssistantLine> ByAssistant);
