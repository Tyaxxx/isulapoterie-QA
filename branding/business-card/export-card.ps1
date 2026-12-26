# Run by export-business-card.bat. Exports card.html into export/:
#   card.png   85 x 55 mm at ~760 dpi (2550 x 1650 px), no bleed

$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$out  = Join-Path $here 'export'
. (Join-Path $here '..\..\tools\browser.ps1')
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force $out | Out-Null

# The browser's visible area can be a few pixels smaller than the window, which leaves a
# blank strip at the edge. So: capture a larger window, then crop exactly the card.
# Whole-number scale only (a fractional one also leaves blank lines).
$scale = 3
$raw = Join-Path $env:TEMP 'isula-card-raw.png'
$url = ([Uri](Join-Path $here 'card.html')).AbsoluteUri
Save-Screenshot "$url`?png" $raw 1000 700 $scale

$src = [Drawing.Bitmap]::FromFile($raw)
$dst = $src.Clone((New-Object Drawing.Rectangle 0, 0, (850 * $scale), (550 * $scale)), [Drawing.Imaging.PixelFormat]::Format24bppRgb)
$card = Join-Path $out 'card.png'
$dst.Save($card, [Drawing.Imaging.ImageFormat]::Png)
$dst.Dispose(); $src.Dispose()
Remove-Item $raw

Write-Host ("OK      export\card.png  ({0:N0} KB)" -f ((Get-Item $card).Length / 1KB))
