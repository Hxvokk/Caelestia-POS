# Imagen de la API de Caelestia POS (ASP.NET Core / .NET 11).
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src
COPY Api.csproj ./
RUN dotnet restore
COPY . ./
RUN dotnet publish Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:11.0
WORKDIR /app
COPY --from=build /app ./
# El proxy de Azure termina HTTPS y reenvía a este puerto por HTTP.
ENV ASPNETCORE_HTTP_PORTS=8080 \
    ASPNETCORE_FORWARDEDHEADERS_ENABLED=true
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "Api.dll"]
