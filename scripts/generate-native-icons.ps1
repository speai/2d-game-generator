<#
.SYNOPSIS
  Generates the original "four tiles" brand assets for the Capacitor Android shell.
.DESCRIPTION
  Replaces the scaffold placeholder icons/splash/vectors (third-party template artwork)
  with this project's own geometric mark (same motif as apps/studio/public/favicon.svg).
  Master SVGs live in platforms/capacitor/resources/; generated PNGs are written to the
  tracked overlay platforms/capacitor/resources/android/ and copied into the local
  (gitignored) platforms/capacitor/android/app/src/main/res/ when that project exists.
  Requires Windows PowerShell 7+ (System.Drawing).
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$shell = (Resolve-Path (Join-Path $PSScriptRoot '..\platforms\capacitor')).Path
$overlay = Join-Path $shell 'resources\android'
$res = Join-Path $shell 'android\app\src\main\res'
$ink = [System.Drawing.ColorTranslator]::FromHtml('#251c13')
$paper = [System.Drawing.ColorTranslator]::FromHtml('#faf8ef')
$tileColors = @(
  [System.Drawing.ColorTranslator]::FromHtml('#f2b179'),
  [System.Drawing.ColorTranslator]::FromHtml('#f67c5f'),
  [System.Drawing.ColorTranslator]::FromHtml('#edc850'),
  [System.Drawing.ColorTranslator]::FromHtml('#f59e0b')
)

function New-RoundedPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $p = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $d = [float](2 * $r)
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

function Draw-Mark($g, [float]$cx, [float]$cy, [float]$size) {
  # Four rounded tiles in a 2x2 grid; matches resources/icon.svg and favicon.svg.
  $gap = [float]($size * 0.08)
  $tile = [float](($size - $gap) / 2)
  $r = [float]($tile * 0.24)
  $x0 = [float]($cx - $size / 2)
  $y0 = [float]($cy - $size / 2)
  $x1 = [float]($x0 + $tile + $gap)
  $y1 = [float]($y0 + $tile + $gap)
  $coords = @(
    @{ X = $x0; Y = $y0; C = $tileColors[0] },
    @{ X = $x1; Y = $y0; C = $tileColors[1] },
    @{ X = $x0; Y = $y1; C = $tileColors[2] },
    @{ X = $x1; Y = $y1; C = $tileColors[3] }
  )
  foreach ($at in $coords) {
    $path = New-RoundedPath $at.X $at.Y $tile $tile $r
    $brush = [System.Drawing.SolidBrush]::new($at.C)
    $g.FillPath($brush, $path)
    $brush.Dispose(); $path.Dispose()
  }
}

function New-Canvas([int]$w, [int]$h) {
  $bmp = [System.Drawing.Bitmap]::new($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  return @{ Bitmap = $bmp; Graphics = $g }
}

function Save-Canvas($canvas, [string]$path) {
  $dir = Split-Path -Parent $path
  if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
  $canvas.Graphics.Dispose()
  $canvas.Bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $canvas.Bitmap.Dispose()
}

if (Test-Path -LiteralPath $overlay) { Remove-Item -LiteralPath $overlay -Recurse -Force }
New-Item -ItemType Directory -Force -Path $overlay | Out-Null

# --- Launcher icons (legacy square + round) and adaptive foregrounds ---------
$densities = @{ mdpi = 1.0; hdpi = 1.5; xhdpi = 2.0; xxhdpi = 3.0; xxxhdpi = 4.0 }
foreach ($d in $densities.Keys) {
  $scale = $densities[$d]
  $dir = Join-Path $overlay "mipmap-$d"

  # Legacy square icon: 48dp base, rounded dark tile + mark.
  $s = [int](48 * $scale)
  $c = New-Canvas $s $s
  $bgPath = New-RoundedPath 0 0 $s $s ($s * 0.22)
  $bgBrush = [System.Drawing.SolidBrush]::new($ink)
  $c.Graphics.FillPath($bgBrush, $bgPath)
  $bgBrush.Dispose(); $bgPath.Dispose()
  Draw-Mark $c.Graphics ($s / 2) ($s / 2) ($s * 0.64)
  Save-Canvas $c (Join-Path $dir 'ic_launcher.png')

  # Legacy round icon: circular dark tile + mark.
  $c = New-Canvas $s $s
  $bgBrush = [System.Drawing.SolidBrush]::new($ink)
  $c.Graphics.FillEllipse($bgBrush, 0, 0, $s, $s)
  $bgBrush.Dispose()
  Draw-Mark $c.Graphics ($s / 2) ($s / 2) ($s * 0.62)
  Save-Canvas $c (Join-Path $dir 'ic_launcher_round.png')

  # Adaptive foreground: transparent, mark inside the 66dp safe zone of 108dp.
  $f = [int](108 * $scale)
  $c = New-Canvas $f $f
  Draw-Mark $c.Graphics ($f / 2) ($f / 2) ($f * 0.54)
  Save-Canvas $c (Join-Path $dir 'ic_launcher_foreground.png')
}

# --- Splashes (portrait + landscape, matching Capacitor template sizes) ------
$splashes = @{
  'drawable\splash.png' = @(480, 320)
  'drawable-land-hdpi\splash.png' = @(800, 480)
  'drawable-land-mdpi\splash.png' = @(480, 320)
  'drawable-land-xhdpi\splash.png' = @(1280, 720)
  'drawable-land-xxhdpi\splash.png' = @(1600, 960)
  'drawable-land-xxxhdpi\splash.png' = @(1920, 1280)
  'drawable-port-hdpi\splash.png' = @(480, 800)
  'drawable-port-mdpi\splash.png' = @(320, 480)
  'drawable-port-xhdpi\splash.png' = @(720, 1280)
  'drawable-port-xxhdpi\splash.png' = @(960, 1600)
  'drawable-port-xxxhdpi\splash.png' = @(1280, 1920)
}
foreach ($rel in $splashes.Keys) {
  $w = $splashes[$rel][0]; $h = $splashes[$rel][1]
  $c = New-Canvas $w $h
  $brush = [System.Drawing.SolidBrush]::new($paper)
  $c.Graphics.FillRectangle($brush, 0, 0, $w, $h)
  $brush.Dispose()
  $mark = [Math]::Min($w, $h) * 0.30
  Draw-Mark $c.Graphics ($w / 2) ($h / 2) $mark
  Save-Canvas $c (Join-Path $overlay $rel)
}

# --- Adaptive icon XML overlay ------------------------------------------------
$valuesXml = @'
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#251C13</color>
</resources>
'@
$bgXml = @'
<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#251C13"
        android:pathData="M0,0h108v108h-108z" />
</vector>
'@
$fgXml = @'
<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#F2B179"
        android:pathData="M31.28,24.84 h13.95 a6.44,6.44 0 0 1 6.44,6.44 v13.95 a6.44,6.44 0 0 1 -6.44,6.44 h-13.95 a6.44,6.44 0 0 1 -6.44,-6.44 v-13.95 a6.44,6.44 0 0 1 6.44,-6.44 z" />
    <path
        android:fillColor="#F67C5F"
        android:pathData="M62.78,24.84 h13.95 a6.44,6.44 0 0 1 6.44,6.44 v13.95 a6.44,6.44 0 0 1 -6.44,6.44 h-13.95 a6.44,6.44 0 0 1 -6.44,-6.44 v-13.95 a6.44,6.44 0 0 1 6.44,-6.44 z" />
    <path
        android:fillColor="#EDC850"
        android:pathData="M31.28,56.34 h13.95 a6.44,6.44 0 0 1 6.44,6.44 v13.95 a6.44,6.44 0 0 1 -6.44,6.44 h-13.95 a6.44,6.44 0 0 1 -6.44,-6.44 v-13.95 a6.44,6.44 0 0 1 6.44,-6.44 z" />
    <path
        android:fillColor="#F59E0B"
        android:pathData="M62.78,56.34 h13.95 a6.44,6.44 0 0 1 6.44,6.44 v13.95 a6.44,6.44 0 0 1 -6.44,6.44 h-13.95 a6.44,6.44 0 0 1 -6.44,-6.44 v-13.95 a6.44,6.44 0 0 1 6.44,-6.44 z" />
</vector>
'@
$xmls = @{
  'values\ic_launcher_background.xml' = $valuesXml
  'drawable\ic_launcher_background.xml' = $bgXml
  'drawable-v24\ic_launcher_foreground.xml' = $fgXml
}
foreach ($rel in $xmls.Keys) {
  $path = Join-Path $overlay $rel
  $dir = Split-Path -Parent $path
  if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
  Set-Content -LiteralPath $path -Value $xmls[$rel] -Encoding UTF8
}

# --- Sync overlay into the local generated Android project when present ------
if (Test-Path -LiteralPath $res) {
  Get-ChildItem -LiteralPath $overlay -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($overlay.Length + 1)
    $dest = Join-Path $res $rel
    $dir = Split-Path -Parent $dest
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
    Copy-Item -LiteralPath $_.FullName -Destination $dest -Force
  }
  Write-Host "Synced original brand assets into $res"
}
Write-Host "Generated original brand overlay under $overlay"