param([string]$PatchFile = "patch.txt")
$ErrorActionPreference = "Stop"
$rootPath = [System.IO.Path]::GetFullPath($PSScriptRoot)
$utf8NoBom = New-Object System.Text.UTF8Encoding($false, $true)
$patchPath = if ([System.IO.Path]::IsPathRooted($PatchFile)) { $PatchFile } else { Join-Path $rootPath $PatchFile }
if (-not (Test-Path -LiteralPath $patchPath -PathType Leaf)) { throw "Patch file not found: $patchPath" }
$text = [System.IO.File]::ReadAllText($patchPath, $utf8NoBom)
if ($text.StartsWith([char]0xFEFF)) { $text = $text.Substring(1) }
$text = $text.Replace("`r`n", "`n").Replace("`r", "`n")
$lines = $text.Split("`n")
$writes = New-Object System.Collections.Generic.List[object]
$currentPath = $null
$body = New-Object System.Collections.Generic.List[string]
$seen = @{}
foreach ($line in $lines) {
  if ($line.StartsWith("===FILE===")) {
    if ($null -ne $currentPath) { throw "Missing ===END=== before the next file" }
    $relativePath = $line.Substring(10).Trim()
    if ([string]::IsNullOrWhiteSpace($relativePath) -or [System.IO.Path]::IsPathRooted($relativePath) -or $relativePath.Contains(":")) { throw "Invalid relative file path: $relativePath" }
    $resolvedPath = [System.IO.Path]::GetFullPath((Join-Path $rootPath $relativePath))
    if (-not $resolvedPath.StartsWith($rootPath + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) { throw "Patch path escapes the project: $relativePath" }
    $relativeParts = $relativePath.Replace("/", "\").Split("\")
    if ($relativeParts -contains "..") { throw "Parent traversal is not allowed" }
    if ($seen.ContainsKey($resolvedPath.ToLowerInvariant())) { throw "Duplicate file in patch: $relativePath" }
    $seen[$resolvedPath.ToLowerInvariant()] = $true
    $currentPath = $resolvedPath
    $body.Clear()
  } elseif ($line -eq "===END===") {
    if ($null -eq $currentPath) { throw "Unexpected ===END===" }
    $writes.Add([PSCustomObject]@{ Path = $currentPath; Text = ([string]::Join("`n", $body) + "`n") })
    $currentPath = $null
  } elseif ($null -ne $currentPath) {
    $body.Add($line)
  } elseif (-not [string]::IsNullOrWhiteSpace($line)) {
    throw "Only ===FILE=== blocks are allowed outside file content"
  }
}
if ($null -ne $currentPath) { throw "Missing final ===END===" }
if ($writes.Count -eq 0) { throw "Patch contains no files" }
$backupRoot = Join-Path $rootPath ("patch-backups\" + (Get-Date -Format "yyyyMMdd-HHmmss-fff"))
foreach ($write in $writes) {
  $walkPath = [System.IO.Path]::GetDirectoryName($write.Path)
  while ($walkPath.Length -ge $rootPath.Length) {
    if (Test-Path -LiteralPath $walkPath) {
      $entry = Get-Item -LiteralPath $walkPath -Force
      if (($entry.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { throw "Patch cannot write through a link: $walkPath" }
    }
    if ($walkPath -eq $rootPath) { break }
    $walkPath = [System.IO.Path]::GetDirectoryName($walkPath)
  }
  if (Test-Path -LiteralPath $write.Path) {
    $entry = Get-Item -LiteralPath $write.Path -Force
    if ($entry.PSIsContainer -or (($entry.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0)) { throw "Target is not a regular file: $($write.Path)" }
  }
}
foreach ($write in $writes) {
  if (Test-Path -LiteralPath $write.Path -PathType Leaf) {
    $relative = $write.Path.Substring($rootPath.Length).TrimStart([char[]]"\/")
    $backupPath = Join-Path $backupRoot $relative
    [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($backupPath)) | Out-Null
    [System.IO.File]::Copy($write.Path, $backupPath, $false)
  }
  [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($write.Path)) | Out-Null
  [System.IO.File]::WriteAllText($write.Path, $write.Text, $utf8NoBom)
  Write-Host ("Written: " + $write.Path.Substring($rootPath.Length + 1))
}
Write-Host ("Applied " + $writes.Count + " file(s), UTF-8 without BOM.")
