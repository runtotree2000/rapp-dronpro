# สำหรับ deploy ไป Cloud Run (หรือที่อื่นที่รัน container ได้)
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY DronePro.Api/DronePro.Api.csproj DronePro.Api/
RUN dotnet restore DronePro.Api/DronePro.Api.csproj
COPY DronePro.Api/ DronePro.Api/
RUN dotnet publish DronePro.Api/DronePro.Api.csproj -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
# QuestPDF (SkiaSharp) ต้องใช้ fontconfig และ tzdata สำหรับ Asia/Bangkok
RUN apt-get update && apt-get install -y --no-install-recommends libfontconfig1 tzdata && rm -rf /var/lib/apt/lists/*
COPY --from=build /app .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "DronePro.Api.dll"]
