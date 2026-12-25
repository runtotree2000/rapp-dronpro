using DronePro.Api.Infrastructure;
using DronePro.Api.Services;
using Google.Api.Gax;
using Google.Cloud.Firestore;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

// Cloud Run ส่งพอร์ตมาทาง PORT
var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrEmpty(port)) builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
var projectId = cfg["Firebase:ProjectId"] ?? throw new InvalidOperationException("ตั้งค่า Firebase:ProjectId ก่อน");
var useAuthEmulator = cfg.GetValue<bool>("Firebase:AuthEmulator") && builder.Environment.IsDevelopment();

// ---------- Firestore ----------
// โปรดักชัน: ใช้ service account ผ่าน GOOGLE_APPLICATION_CREDENTIALS (หรือสิทธิ์ของ Cloud Run)
// พัฒนา: ตั้ง FIRESTORE_EMULATOR_HOST=localhost:8080 แล้วจะต่อ emulator ให้เอง
builder.Services.AddSingleton(_ => new FirestoreDbBuilder
{
    ProjectId = projectId,
    EmulatorDetection = EmulatorDetection.EmulatorOrProduction
}.Build());
builder.Services.AddSingleton<Db>();
builder.Services.AddScoped<SettingsService>();
builder.Services.AddScoped<JobService>();
builder.Services.AddScoped<ExpenseService>();
builder.Services.AddScoped<ReportService>();
builder.Services.AddSingleton<PdfService>();

// ---------- ยืนยันตัวตนด้วย Firebase ID token ----------
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;
    var issuer = $"https://securetoken.google.com/{projectId}";
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true, ValidIssuer = issuer,
        ValidateAudience = true, ValidAudience = projectId,
        ValidateLifetime = true
    };
    if (useAuthEmulator)
    {
        // Auth emulator ออก token ที่ไม่มีลายเซ็น ใช้เฉพาะตอนพัฒนาเท่านั้น
        o.RequireHttpsMetadata = false;
        o.TokenValidationParameters.RequireSignedTokens = false;
        o.TokenValidationParameters.ValidateIssuerSigningKey = false;
        o.TokenValidationParameters.SignatureValidator = (token, _) => new JsonWebToken(token);
    }
    else
    {
        o.Authority = issuer;
    }
});
builder.Services.AddAuthorization();

builder.Services.AddControllers();
// CORS: ใช้กับเวอร์ชันเว็บเท่านั้น (แอปมือถือไม่ถูกบังคับด้วย CORS)
// prod: อนุญาตเฉพาะโดเมนใน Cors:Origins เช่น https://<project>.web.app
var corsOrigins = cfg.GetSection("Cors:Origins").Get<string[]>() ?? Array.Empty<string>();
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
{
    if (corsOrigins.Length > 0) p.WithOrigins(corsOrigins);
    else if (builder.Environment.IsDevelopment()) p.AllowAnyOrigin();
    p.AllowAnyHeader().AllowAnyMethod().WithExposedHeaders("Content-Disposition");
}));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "DronePro API", Version = "v1" });
    var scheme = new OpenApiSecurityScheme
    {
        Name = "Authorization", Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT",
        In = ParameterLocation.Header, Description = "Firebase ID token",
        Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
    };
    c.AddSecurityDefinition("Bearer", scheme);
    c.AddSecurityRequirement(new OpenApiSecurityRequirement { [scheme] = Array.Empty<string>() });
});

var app = builder.Build();
PdfService.Init(app.Environment.ContentRootPath, app.Logger);

app.UseMiddleware<ErrorMiddleware>();
// Swagger เปิดเฉพาะตอนพัฒนา (หรือเปิดเองด้วย Swagger:Enabled=true)
if (app.Environment.IsDevelopment() || cfg.GetValue<bool>("Swagger:Enabled"))
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
if (corsOrigins.Length == 0 && !app.Environment.IsDevelopment())
    app.Logger.LogWarning("ยังไม่ได้ตั้ง Cors:Origins เวอร์ชันเว็บจะเรียก API ไม่ได้ (แอปมือถือใช้ได้ปกติ)");
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { ok = true, today = Thai.Ymd(Thai.Today()) }));

app.Run();
