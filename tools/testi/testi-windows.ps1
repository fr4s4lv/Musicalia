# Musicalia — lettura delle scritte di una pagina di spartito su Windows (riconoscimento del testo di sistema).
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File testi-windows.ps1 <immagine>
# Scrive {"larghezza","altezza","righe":[{"testo","x","y","w","h"}]} in pixel, origine in alto a sinistra.
param([string]$Percorso)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
function Scrivi($o) { [Console]::Out.Write(($o | ConvertTo-Json -Depth 5 -Compress)); exit 0 }
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
  $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
      $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
  function Attendi($op, [Type]$tipo) { $t = $asTask.MakeGenericMethod($tipo).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
  $file = Attendi ([Windows.Storage.StorageFile]::GetFileFromPathAsync((Resolve-Path $Percorso).Path)) ([Windows.Storage.StorageFile])
  $flusso = Attendi ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $dec = Attendi ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($flusso)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $w = [double]$dec.PixelWidth; $h = [double]$dec.PixelHeight
  # il riconoscimento di Windows accetta immagini fino a 10000 pixel di lato: oltre si rimpicciolisce
  $scala = [Math]::Min(1.0, [Windows.Media.Ocr.OcrEngine]::MaxImageDimension / [Math]::Max($w, $h))
  $tr = New-Object Windows.Graphics.Imaging.BitmapTransform
  $tr.ScaledWidth = [uint32]($w * $scala); $tr.ScaledHeight = [uint32]($h * $scala)
  $bmp = Attendi ($dec.GetSoftwareBitmapAsync([Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8, [Windows.Graphics.Imaging.BitmapAlphaMode]::Premultiplied, $tr,
      [Windows.Graphics.Imaging.ExifOrientationMode]::IgnoreExifOrientation, [Windows.Graphics.Imaging.ColorManagementMode]::DoNotColorManage)) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $motore = $null
  foreach ($l in @('it', 'it-IT', 'en-US')) {
    try { $motore = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage((New-Object Windows.Globalization.Language $l)) } catch {}
    if ($motore) { break }
  }
  if (-not $motore) { $motore = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
  if (-not $motore) { Scrivi @{ larghezza = $w; altezza = $h; righe = @() } }
  $ris = Attendi ($motore.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
  $righe = @()
  foreach ($r in $ris.Lines) {
    $x0 = 1e9; $y0 = 1e9; $x1 = 0; $y1 = 0
    foreach ($p in $r.Words) { $b = $p.BoundingRect
      $x0 = [Math]::Min($x0, $b.X); $y0 = [Math]::Min($y0, $b.Y); $x1 = [Math]::Max($x1, $b.X + $b.Width); $y1 = [Math]::Max($y1, $b.Y + $b.Height) }
    $righe += @{ testo = $r.Text; x = $x0 / $scala; y = $y0 / $scala; w = ($x1 - $x0) / $scala; h = ($y1 - $y0) / $scala }
  }
  Scrivi @{ larghezza = $w; altezza = $h; righe = $righe }
} catch {
  Scrivi @{ righe = @(); errore = "$_" }
}
