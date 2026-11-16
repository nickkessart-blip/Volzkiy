$patchFile = "patch.txt"
if (-not (Test-Path $patchFile)) {
    Write-Host "ERROR: patch.txt not found!" -ForegroundColor Red
    exit
}

$content = Get-Content $patchFile -Raw -Encoding UTF8
$pattern = "(?s)===FILE===\s*(.*?)\s*\r?\n(.*?)===END==="
$matches = [regex]::Matches($content, $pattern)

if ($matches.Count -eq 0) {
    Write-Host "ERROR: No blocks found in patch.txt" -ForegroundColor Yellow
    exit
}

# Создаем кодировку UTF-8 БЕЗ BOM (чтобы Node.js не ругался)
$utf8NoBom = New-Object System.Text.UTF8Encoding $False

foreach ($m in $matches) {
    $path = $m.Groups[1].Value.Trim()
    $fileContent = $m.Groups[2].Value.Trim()
    
    $dir = Split-Path $path -Parent
    if ($dir -and -not (Test-Path $dir)) { 
        New-Item -ItemType Directory -Path $dir -Force | Out-Null 
    }
    
    # Записываем файл без BOM
    [System.IO.File]::WriteAllText((Join-Path (Get-Location) $path), $fileContent, $utf8NoBom)
    Write-Host "Updated file: $path" -ForegroundColor Green
}

Write-Host "Patch applied successfully!" -ForegroundColor Cyan