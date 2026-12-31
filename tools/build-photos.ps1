<#
  Rebuilds website/photos from a folder of original photos that is not trusted.
  Run by the workflow of the isulapoterie-photos repository, which publishes the photos
  sent from the Mac. Exit 0 = website/photos is ready to commit. Any other exit = discard
  this copy of the project: website/photos may be half updated.

  It is kept here, not in isulapoterie-photos: the key on the Mac can change any file of
  that repository, and this script runs next to the key that writes to the website.

  The photo tools only warn when they skip a photo. Nobody reads warnings in a workflow,
  so everything they would skip or publish unprotected is an error here.

  NB: this file must stay ASCII (Windows PowerShell 5.1 reads BOM-less .ps1 files as ANSI).
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)] [string]$PhotosDir,
  # Commit the photos come from: published as photos/source.json
  [Parameter(Mandatory)] [ValidatePattern('^[0-9a-f]{40}$')] [string]$SourceCommit,
  [switch]$AllowLargeDrop
)

$ErrorActionPreference = 'Stop'
$PHOTO_EXT = @('.jpg', '.jpeg', '.png')
$IGNORED = @('readme.txt', 'title.txt', 'thumbs.db', 'desktop.ini', '.ds_store')
$utf8 = New-Object Text.UTF8Encoding $false

function Stop-Build([string]$message) {
  [Console]::Error.WriteLine("Error: $message")
  exit 1
}

function Get-PublishedCount([string]$photosJs) {
  $match = [regex]::Match([IO.File]::ReadAllText($photosJs), '(?s)window\.ISULA_PHOTOS\s*=\s*(\{.*\});')
  if (-not $match.Success) { Stop-Build "photos.js is not readable: $photosJs" }
  $count = 0
  foreach ($category in (ConvertFrom-Json $match.Groups[1].Value).categories) { $count += @($category.photos).Count }
  return $count
}

try {
  $photos = (Resolve-Path -LiteralPath $PhotosDir).ProviderPath
  $published = Join-Path (Split-Path -Parent $PSScriptRoot) 'website\photos'
  $state = Join-Path $published '.correction-state.json'
  $photosJs = Join-Path $published 'photos.js'

  # 1. Only photos, each in a category folder. A link could publish another file of this computer.
  $refused = @()
  foreach ($item in @(Get-Item -LiteralPath $photos -Force) + @(Get-ChildItem -LiteralPath $photos -Recurse -Force)) {
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { Stop-Build "links are not allowed: $($item.FullName)" }
  }
  foreach ($file in Get-ChildItem -LiteralPath $photos -File -Force) {
    if ($IGNORED -notcontains $file.Name.ToLower()) { $refused += $file.Name + ' (not in a category folder)' }
  }
  $sourceCount = 0
  foreach ($category in Get-ChildItem -LiteralPath $photos -Directory -Force) {
    foreach ($item in Get-ChildItem -LiteralPath $category.FullName -Force) {
      $name = $category.Name + '/' + $item.Name
      if ($item.PSIsContainer) { $refused += "$name (subfolder)" }
      elseif ($item.Name -eq 'title.txt' -and $item.Length -gt 1000) { $refused += "$name (too long for a title)" }
      elseif ($IGNORED -contains $item.Name.ToLower()) { continue }
      elseif ($item.Name.StartsWith('.') -or $PHOTO_EXT -notcontains $item.Extension.ToLower()) { $refused += "$name (not a .jpg, .jpeg or .png photo)" }
      else { $sourceCount++ }
    }
  }
  if ($refused.Count -gt 0) { Stop-Build ("these files cannot be published:`n  " + ($refused -join "`n  ")) }

  $before = 0
  if (Test-Path -LiteralPath $photosJs) { $before = Get-PublishedCount $photosJs }

  # 2. The usual photo tools. Their record is kept next to the photos it describes; the seed
  #    avoids recomputing the photos published before this script existed.
  if (-not (Test-Path -LiteralPath $state)) { Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'correction-state.seed.json') -Destination $state }
  $comparison = Join-Path ([IO.Path]::GetTempPath()) ('isula-comparison-' + [guid]::NewGuid() + '.html')
  try {
    & (Join-Path $PSScriptRoot 'correct-photos.ps1') -SourceDir $photos -OutputDir $published -StateFile $state -ComparisonFile $comparison
    if ($LASTEXITCODE -ne 0) { Stop-Build 'correct-photos.ps1 failed (see above).' }
  } finally {
    Remove-Item -LiteralPath $comparison -Force -ErrorAction SilentlyContinue
  }
  & (Join-Path $PSScriptRoot 'generate-photos.ps1') -PhotosDir $published -OutFile $photosJs
  if ($LASTEXITCODE -ne 0) { Stop-Build 'generate-photos.ps1 failed (see above).' }

  # 3. Every photo is published, none is left over
  $listed = Get-PublishedCount $photosJs
  $images = @(Get-ChildItem -LiteralPath $published -Directory | Get-ChildItem -File | Where-Object { $_.Name -ne 'title.txt' }).Count
  if ($listed -ne $sourceCount -or $images -ne $sourceCount) {
    Stop-Build "$sourceCount source photos, but $images published files and $listed photos in photos.js. Look for two photos with the same name."
  }

  # 4. Same limit as Publier.command
  if (-not $AllowLargeDrop -and $listed * 2 -lt $before) {
    Stop-Build "the website would go from $before to $listed photos. If this is intended, run the workflow by hand with allow_large_drop."
  }

  # Read by Publier.command to know that the website is up to date
  [IO.File]::WriteAllText((Join-Path $published 'source.json'), "{`"commit`":`"$SourceCommit`"}`n", $utf8)
  Write-Host "$listed photos ready (before: $before)."
  exit 0
} catch {
  Stop-Build $_.Exception.Message
}
