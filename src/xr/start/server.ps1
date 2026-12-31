# Shows the files of this folder to the browser on this computer, and to nobody else. Closing the window ends it.
param([int]$Port = 47815, [switch]$Quiet)
$root = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot)).TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.txt' = 'text/plain; charset=utf-8' }
$web = New-Object Net.HttpListener; $web.Prefixes.Add("http://localhost:$Port/")
$page = "http://localhost:$Port/vr.html"
try { $web.Start() } catch { Write-Host "Port $Port is in use. If the game is already open in another window like this one, use that one."; if (-not $Quiet) { Read-Host 'Press Enter to close' }; exit 1 }
Write-Host 'Tolliver Deep, headset version'; Write-Host ''; Write-Host "The game is at $page"; Write-Host 'Leave this window open while you play.'
if (-not $Quiet) { try { Start-Process chrome $page } catch { Write-Host 'Chrome was not found. Please open the address above in Chrome.' } }
while ($web.IsListening) {
  $c = $web.GetContext(); $r = $c.Response
  try {
    $name = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/'); if ($name -eq '') { $name = 'vr.html' }
    $file = [IO.Path]::GetFullPath([IO.Path]::Combine($root, $name)); $type = $types[[IO.Path]::GetExtension($file).ToLower()]
    if ($type -and $file.StartsWith($root) -and [IO.File]::Exists($file)) {
      $s = [IO.File]::OpenRead($file); try { $r.ContentType = $type; $r.Headers.Add('Cache-Control', 'no-cache'); $r.ContentLength64 = $s.Length; if ($c.Request.HttpMethod -ne 'HEAD') { $s.CopyTo($r.OutputStream) } } finally { $s.Close() }
    } else { $r.StatusCode = 404 }
  } catch { } finally { try { $r.Close() } catch { } }
}
