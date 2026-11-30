# Shrinks a PNG to a given width (height keeps the aspect ratio) with Windows' own imaging (WPF, high-quality
# scaling), keeping the alpha channel. Used 2026-11-30 to cut oversized UI images (owner: UI images did not show
# on the first visit after publishing - big files download late). Originals: sound-design/image-originals.
# Usage: powershell -File sound-design/resize-png.ps1 <in.png> <out.png> <width>
param([string]$In, [string]$Out, [int]$Width)
Add-Type -AssemblyName PresentationCore
$inFull = (Resolve-Path $In).Path
$s = [System.IO.File]::OpenRead($inFull)
$dec = [System.Windows.Media.Imaging.BitmapDecoder]::Create($s, [System.Windows.Media.Imaging.BitmapCreateOptions]::PreservePixelFormat, [System.Windows.Media.Imaging.BitmapCacheOption]::OnLoad)
$s.Close()
$f = $dec.Frames[0]
if ($f.PixelWidth -le $Width) { Write-Output "skip $In ($($f.PixelWidth) <= $Width)"; exit 0 }
$k = $Width / $f.PixelWidth
$scaled = New-Object System.Windows.Media.Imaging.TransformedBitmap($f, (New-Object System.Windows.Media.ScaleTransform($k, $k)))
$conv = New-Object System.Windows.Media.Imaging.FormatConvertedBitmap($scaled, [System.Windows.Media.PixelFormats]::Bgra32, $null, 0)
$enc = New-Object System.Windows.Media.Imaging.PngBitmapEncoder
$enc.Interlace = [System.Windows.Media.Imaging.PngInterlaceOption]::Off
$enc.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($conv))
$outFull = [System.IO.Path]::GetFullPath($Out)
$o = [System.IO.File]::Create($outFull)
$enc.Save($o)
$o.Close()
Write-Output "resized $In $($f.PixelWidth)x$($f.PixelHeight) -> $($conv.PixelWidth)x$($conv.PixelHeight)"
