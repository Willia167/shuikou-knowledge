$ErrorActionPreference = 'Stop'
$env:CDN_DIR = Join-Path $PSScriptRoot '../local/cdn'
New-Item -ItemType Directory -Force -Path $env:CDN_DIR | Out-Null
$src = (Get-Content "$PSScriptRoot/../public/index.html","$PSScriptRoot/../public/imports.js" -Raw) -join "`n"
$libs = [regex]::Matches($src,'https://cdn\.jsdelivr\.net/npm/[^"\s]+\.js(?:"[\s,]+(?:integrity=)?")sha384-([A-Za-z0-9+/=]+)')
if ($libs.Count -ne 6) { throw 'Unexpected CDN manifest' }
foreach ($lib in $libs) {
    $url = $lib.Value.Split('"')[0]
    $dest = Join-Path $env:CDN_DIR ($url.Split('/')[-1])
    if (!(Test-Path $dest)) {
        curl.exe --proto '=https' -fsS $url -o $dest
        if ($LASTEXITCODE) { throw "Download failed $url" }
    }
    $digest = [Security.Cryptography.SHA384]::HashData([IO.File]::ReadAllBytes($dest))
    if ([Convert]::ToBase64String($digest) -cne $lib.Groups[1].Value) { throw "SRI mismatch $url" }
}
Write-Output 'Verified 6 CDN scripts'
