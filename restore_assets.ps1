$ErrorActionPreference = "Stop"
$rootPath = [System.IO.Path]::GetFullPath($PSScriptRoot)
$utf8NoBom = New-Object System.Text.UTF8Encoding($false, $true)
$backupRoot = Join-Path $rootPath ("embedded-backups\" + (Get-Date -Format "yyyyMMdd-HHmmss-fff"))
function Write-EmbeddedFile([string]$relative, [byte[]]$bytes) {
  $target = [System.IO.Path]::GetFullPath((Join-Path $rootPath $relative))
  if (-not $target.StartsWith($rootPath + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) { throw "Path escapes project" }
  $parent = [System.IO.Path]::GetDirectoryName($target)
  while ($parent.Length -ge $rootPath.Length) {
    if (Test-Path -LiteralPath $parent) {
      $entry = Get-Item -LiteralPath $parent -Force
      if (($entry.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { throw "Cannot write through a link" }
    }
    if ($parent -eq $rootPath) { break }
    $parent = [System.IO.Path]::GetDirectoryName($parent)
  }
  if (Test-Path -LiteralPath $target) {
    $entry = Get-Item -LiteralPath $target -Force
    if ($entry.PSIsContainer -or (($entry.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0)) { throw "Target is not a regular file" }
  }
  if (Test-Path -LiteralPath $target -PathType Leaf) {
    $old = [System.IO.File]::ReadAllBytes($target)
    if ([System.Convert]::ToBase64String($old) -eq [System.Convert]::ToBase64String($bytes)) { return }
    $backup = Join-Path $backupRoot $relative
    [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($backup)) | Out-Null
    [System.IO.File]::Copy($target, $backup, $false)
  }
  [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($target)) | Out-Null
  [System.IO.File]::WriteAllBytes($target, $bytes)
}
function Read-EmbeddedJson([string]$relative, [string]$variable) {
  $source = [System.IO.File]::ReadAllText((Join-Path $rootPath $relative), $utf8NoBom)
  $pattern = "^\s*window\." + [System.Text.RegularExpressions.Regex]::Escape($variable) + "\s*=\s*(\{[\s\S]*\})\s*;\s*$"
  $match = [System.Text.RegularExpressions.Regex]::Match($source, $pattern)
  if (-not $match.Success) { throw "Invalid embedded data: $relative" }
  return ($match.Groups[1].Value | ConvertFrom-Json)
}
$models = Read-EmbeddedJson "game/js/world/asset-data.js" "RUBEZH_ASSETS"
foreach ($property in $models.PSObject.Properties) {
  if ($property.Name -notmatch "^[A-Za-z0-9_-]+$") { throw "Invalid model name" }
  Write-EmbeddedFile ("game/assets/models/" + $property.Name + ".glb") ([System.Convert]::FromBase64String($property.Value))
}
$audio = Read-EmbeddedJson "game/js/world/audio-data.js" "RUBEZH_AUDIO"
foreach ($property in $audio.PSObject.Properties) {
  if ($property.Name -notmatch "^[A-Za-z0-9_-]+\.(mp3|ogg)$") { throw "Invalid audio name" }
  $comma = $property.Value.IndexOf(",")
  if ($comma -lt 0) { throw "Invalid audio data URI" }
  Write-EmbeddedFile ("game/assets/audio/" + $property.Name) ([System.Convert]::FromBase64String($property.Value.Substring($comma + 1)))
}
Write-Host "Embedded GLB and audio files restored. Existing changed files were backed up."
