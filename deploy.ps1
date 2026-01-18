# DatraAI Render Deployment Script
# Deploy backend to Render using API

param(
    [Parameter(Mandatory=$true)]
    [string]$RenderApiKey,
    
    [Parameter(Mandatory=$false)]
    [string]$ServiceId
)

Write-Host "🚀 Deploying DatraAI Backend to Render..." -ForegroundColor Cyan

# Set API endpoint
$apiUrl = "https://api.render.com/v1"
$headers = @{
    "Authorization" = "Bearer $RenderApiKey"
    "Accept" = "application/json"
    "Content-Type" = "application/json"
}

# If ServiceId is provided, trigger manual deploy
if ($ServiceId) {
    Write-Host "📦 Triggering deployment for service: $ServiceId" -ForegroundColor Green
    
    $deployUrl = "$apiUrl/services/$ServiceId/deploys"
    
    try {
        $response = Invoke-RestMethod -Uri $deployUrl -Method Post -Headers $headers
        Write-Host "✅ Deployment triggered successfully!" -ForegroundColor Green
        Write-Host "Deploy ID: $($response.id)" -ForegroundColor Cyan
        Write-Host "Status: $($response.status)" -ForegroundColor Yellow
        Write-Host ""
        Write-Host "Check status at: https://dashboard.render.com/web/$ServiceId" -ForegroundColor Blue
    }
    catch {
        Write-Host "❌ Deployment failed: $_" -ForegroundColor Red
        Write-Host "Response: $($_.Exception.Response)" -ForegroundColor Red
        exit 1
    }
}
else {
    Write-Host "📋 Listing your Render services..." -ForegroundColor Yellow
    
    try {
        $services = Invoke-RestMethod -Uri "$apiUrl/services" -Method Get -Headers $headers
        
        Write-Host "`nYour services:" -ForegroundColor Green
        foreach ($service in $services) {
            Write-Host "  - Name: $($service.name)" -ForegroundColor Cyan
            Write-Host "    ID: $($service.id)" -ForegroundColor Gray
            Write-Host "    Type: $($service.type)" -ForegroundColor Gray
            Write-Host ""
        }
        
        Write-Host "To deploy, run:" -ForegroundColor Yellow
        Write-Host "  .\deploy.ps1 -RenderApiKey YOUR_API_KEY -ServiceId SERVICE_ID" -ForegroundColor White
    }
    catch {
        Write-Host "❌ Failed to fetch services: $_" -ForegroundColor Red
        exit 1
    }
}
