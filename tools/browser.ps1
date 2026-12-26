# Dot-source this file. Renders web pages to PNG with Edge, Chrome or Brave.

function Find-Browser {
  foreach ($exe in 'msedge.exe', 'chrome.exe', 'brave.exe') {
    foreach ($hive in 'HKLM:', 'HKCU:') {
      $key = "$hive\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\$exe"
      if (Test-Path $key) {
        $path = (Get-ItemProperty $key).'(default)'
        if ($path -and (Test-Path $path)) { return $path }
      }
    }
  }
  throw 'No Edge, Chrome or Brave found on this computer.'
}

# Captures $Url into $Png. The very first launch on a computer can hang forever, and the
# next one works: so each try has a time limit, then the browser is closed and started again.
function Save-Screenshot([string] $Url, [string] $Png, [int] $Width, [int] $Height, [int] $Scale = 1) {
  $browser = Find-Browser
  $arguments = @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    "--user-data-dir=`"$(Join-Path $env:TEMP 'isula-card-export')`"",   # separate profile: works even if the browser is open
    '--default-background-color=00000000', "--force-device-scale-factor=$Scale",
    "--window-size=$Width,$Height", "--screenshot=`"$Png`"", "`"$Url`"")
  if (Test-Path $Png) { Remove-Item $Png }
  foreach ($try in 1..3) {
    $process = Start-Process $browser -ArgumentList $arguments -PassThru -WindowStyle Hidden
    if (-not $process.WaitForExit(25000)) {
      Write-Host 'The browser is slow to start, trying again...'
      cmd /c "taskkill /T /F /PID $($process.Id) >nul 2>&1"
      Start-Sleep 1
    }
    if (Test-Path $Png) { return }
  }
  throw 'The browser did not create the image. Close it completely and try again.'
}
