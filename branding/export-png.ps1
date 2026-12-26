# Run by export-logos.bat. Makes the PNG version of every branding SVG (transparent background):
#   logo/svg/*.svg  ->  logo/png/*.png
#   textures/*.svg  ->  textures/*.png

$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
. (Join-Path $here '..\tools\browser.ps1')
Add-Type -AssemblyName System.Drawing

$longSide = 2000   # pixels, longest side of each PNG
$temp = Join-Path $env:TEMP 'isula-png-export'
New-Item -ItemType Directory -Force $temp, (Join-Path $here 'logo\png') | Out-Null

function Export-Png([string] $svg, [string] $png) {
  if (-not ((Get-Content $svg -Raw) -match 'viewBox="0 0 ([\d.]+) ([\d.]+)"')) { throw "No viewBox in $svg" }
  $w = [double]::Parse($Matches[1], [Globalization.CultureInfo]::InvariantCulture)
  $h = [double]::Parse($Matches[2], [Globalization.CultureInfo]::InvariantCulture)
  $scale = $longSide / [Math]::Max($w, $h)
  $pw = [int][Math]::Round($w * $scale); $ph = [int][Math]::Round($h * $scale)

  $page = Join-Path $temp 'page.html'; $raw = Join-Path $temp 'raw.png'
  $src = ([Uri]$svg).AbsoluteUri
  Set-Content $page "<body style='margin:0;background:transparent'><img src='$src' style='display:block;width:${pw}px;height:${ph}px'></body>" -Encoding ASCII
  # The visible area can be smaller than the window: capture larger, then crop.
  Save-Screenshot ([Uri]$page).AbsoluteUri $raw ([Math]::Max($pw, 600) + 50) ($ph + 200)

  $image = [Drawing.Bitmap]::FromFile($raw)
  $crop = $image.Clone((New-Object Drawing.Rectangle 0, 0, $pw, $ph), [Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $crop.Save($png, [Drawing.Imaging.ImageFormat]::Png)
  $crop.Dispose(); $image.Dispose()
  Write-Host ("OK      {0}  ({1} x {2})" -f $png.Substring($here.Length + 1), $pw, $ph)
}

foreach ($file in Get-ChildItem (Join-Path $here 'logo\svg') -Filter *.svg) {
  Export-Png $file.FullName (Join-Path $here "logo\png\$($file.BaseName).png")
}
foreach ($file in Get-ChildItem (Join-Path $here 'textures') -Filter *.svg) {
  Export-Png $file.FullName (Join-Path $here "textures\$($file.BaseName).png")
}
Remove-Item $temp -Recurse -Force
