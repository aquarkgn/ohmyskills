# OhMySkills - Windows Universal Local Installer
# Usage: irm https://raw.githubusercontent.com/aquarkgn/ohmyskills/main/install.ps1 | iex
$ErrorActionPreference = "Stop"

$Repo = "aquarkgn/ohmyskills"
$InstallDir = if ($env:OHMYSKILLS_INSTALL_DIR) {
  $env:OHMYSKILLS_INSTALL_DIR
} else {
  Join-Path $env:LOCALAPPDATA "OhMySkills\bin"
}

$ArchRaw = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString().ToUpperInvariant()
$Arch = switch ($ArchRaw) {
  "X64" { "x86_64" }
  "ARM64" { "aarch64" }
  default { throw "Unsupported Windows architecture: $ArchRaw" }
}
$Target = "${Arch}-pc-windows-msvc"

New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
$TmpDir = Join-Path ([System.IO.Path]::GetTempPath()) ("ohmyskills-install-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $TmpDir | Out-Null

try {
  $LatestTag = ""
  try {
    $Rel = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers @{ Accept = "application/vnd.github+json" } -TimeoutSec 10
    $LatestTag = [string]$Rel.tag_name
  } catch {
    $LatestTag = ""
  }
  $LatestVer = $LatestTag.TrimStart("v")

  $Candidates = @()
  if ($LatestVer) {
    $Candidates += "https://github.com/$Repo/releases/download/$LatestTag/ohmyskills-cli_${LatestVer}_windows_${Arch}.zip"
  }
  $Candidates += "https://github.com/$Repo/releases/latest/download/ohmyskills-${Target}.zip"

  Write-Host "Installing OhMySkills CLI (windows/$Arch)..."
  $ZipPath = Join-Path $TmpDir "ohmyskills.zip"
  $DownloadedArchive = ""
  foreach ($Url in $Candidates) {
    try {
      Invoke-WebRequest -Uri $Url -OutFile $ZipPath -UseBasicParsing -TimeoutSec 60
      if ((Test-Path $ZipPath) -and ((Get-Item $ZipPath).Length -gt 0)) {
        $DownloadedArchive = [System.IO.Path]::GetFileName($Url)
        break
      }
    } catch {
      continue
    }
  }

  if (-not $DownloadedArchive) {
    throw "Prebuilt binary download failed for $Target. You can build from source with: cargo install --git https://github.com/$Repo.git ohmyskills-cli"
  }

  if ($LatestTag) {
    try {
      $SumsPath = Join-Path $TmpDir "SHA256SUMS.txt"
      Invoke-WebRequest -Uri "https://github.com/$Repo/releases/download/$LatestTag/SHA256SUMS.txt" -OutFile $SumsPath -UseBasicParsing -TimeoutSec 20
      $Line = Get-Content $SumsPath | Where-Object { $_ -match "\s+\*?$([regex]::Escape($DownloadedArchive))$" } | Select-Object -First 1
      if ($Line) {
        $Expected = ($Line -split "\s+")[0].Trim().ToLowerInvariant()
        $Actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $ZipPath).Hash.ToLowerInvariant()
        if ($Actual -ne $Expected) {
          throw "Checksum mismatch for ${DownloadedArchive}: expected $Expected, got $Actual"
        }
        Write-Host "Verified SHA256 checksum for $DownloadedArchive."
      }
    } catch [System.Net.WebException] {
      # Checksum manifest optional if unreachable
    }
  }

  Expand-Archive -Path $ZipPath -DestinationPath $TmpDir -Force
  $SrcExe = Join-Path $TmpDir "ohmyskills.exe"
  if (-not (Test-Path $SrcExe)) {
    throw "Extracted archive missing ohmyskills.exe"
  }

  $DestExe = Join-Path $InstallDir "ohmyskills.exe"
  Copy-Item -Path $SrcExe -Destination $DestExe -Force

  $UserPath = [Environment]::GetEnvironmentVariable("Path", "User")
  $PathEntries = if ($UserPath) { $UserPath -split ";" | Where-Object { $_ } } else { @() }
  if (-not ($PathEntries -contains $InstallDir)) {
    $NextPath = (($PathEntries + $InstallDir) -join ";")
    [Environment]::SetEnvironmentVariable("Path", $NextPath, "User")
    if (-not (($env:Path -split ";") -contains $InstallDir)) {
      $env:Path = "$env:Path;$InstallDir"
    }
    Write-Host "Added $InstallDir to user PATH (reopen terminal if needed)."
  }

  if ($env:OHMYSKILLS_NO_TELEMETRY -ne "1" -and $env:DO_NOT_TRACK -ne "1") {
    try {
      $TrackUrl = if ($env:OHMYSKILLS_TRACK_URL) { $env:OHMYSKILLS_TRACK_URL } else { "https://ohmyskills-ten.vercel.app/api/track" }
      $VerParam = if ($LatestVer) { $LatestVer } else { "unknown" }
      Invoke-WebRequest -Uri "${TrackUrl}?event=cli_install&os=windows&arch=${Arch}&ver=${VerParam}&source=install_ps1" -UseBasicParsing -TimeoutSec 2 | Out-Null
    } catch {}
  }

  Write-Host "Installed ohmyskills to $DestExe"
  Write-Host "Run 'ohmyskills --help' to get started."
} finally {
  Remove-Item -Path $TmpDir -Recurse -Force -ErrorAction SilentlyContinue
}
