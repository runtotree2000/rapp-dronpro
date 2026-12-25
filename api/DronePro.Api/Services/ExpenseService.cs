using DronePro.Api.Infrastructure;
using DronePro.Api.Models;

namespace DronePro.Api.Services;

public class ExpenseService(Db db)
{
    public async Task<List<Expense>> ListAsync(string uid, string from, string to)
    {
        Thai.Parse(from); Thai.Parse(to);
        var snap = await db.Expenses(uid)
            .WhereGreaterThanOrEqualTo("Date", from)
            .WhereLessThanOrEqualTo("Date", to)
            .OrderBy("Date")
            .GetSnapshotAsync();
        return snap.Documents.Select(d => d.ConvertTo<Expense>()).ToList();
    }

    public async Task<Expense> CreateAsync(string uid, ExpenseInput i)
    {
        if (!Catalog.ExpenseCats.Contains(i.Cat)) throw new BadInputException("หมวดรายจ่ายไม่ถูกต้อง");
        var e = new Expense { Date = Thai.Ymd(Thai.Parse(i.Date)), Cat = i.Cat, Amount = i.Amount, Note = i.Note.Trim() };
        var doc = db.Expenses(uid).Document();
        await doc.SetAsync(e);
        e.Id = doc.Id;
        return e;
    }

    public Task DeleteAsync(string uid, string id) => db.Expenses(uid).Document(id).DeleteAsync();
}
