param(
    [switch]$Optimize,
    [string]$CatalogPath,
    [string]$MediaDirectory,
    [ValidateSet('Enabled','Disabled')]
    [string]$MouseMode = 'Enabled'
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/scripts/tizen-config.ps1"
. "$PSScriptRoot/scripts/tv-deploy.ps1"
Assert-TizenCli
if ($MediaDirectory -and -not $CatalogPath) { throw '-MediaDirectory requires -CatalogPath.' }
if ($env:OS -ne 'Windows_NT' -and ($ProjectRoot.Contains("'") -or $ProjectRoot.Contains('$('))) {
    throw 'Choose a plain path for the Tizen CLI.'
}
# Stage exactly the runtime inputs. Never recursively package the working tree.
$sourceConfig = Join-Path $ProjectRoot 'config.xml'
$sourceScript = Join-Path $ProjectRoot 'js\config.js'
$sourceConfigHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $sourceConfig).Hash
$sourceScriptHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $sourceScript).Hash
$stage = Join-Path ([System.IO.Path]::GetTempPath()) ('nmtv-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage -ErrorAction Stop | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
try {
    foreach ($folder in @('js','css','assets','assets/fonts')) {
        New-Item -ItemType Directory -Path (Join-Path $stage $folder) -Force | Out-Null
    }
    foreach ($item in @('index.html','icon.png','config.xml','.project','.tproject','assets/poster-placeholder.svg')) {
        Copy-Item -LiteralPath (Join-Path $ProjectRoot $item) -Destination (Join-Path $stage $item)
    }
    foreach ($pattern in @('js/*.js','css/*.css','assets/fonts/*.ttf','assets/fonts/*-OFL.txt')) {
        Copy-Item -Path (Join-Path $ProjectRoot $pattern) -Destination (Join-Path $stage (Split-Path -Parent $pattern))
    }
    if ($CatalogPath) {
        $catalog = Get-Item -LiteralPath $CatalogPath
        if ($catalog.Length -gt 6291456) { throw 'Catalog exceeds 6 MiB.' }
        $text = [IO.File]::ReadAllText($catalog.FullName)
        $data = $text | ConvertFrom-Json -ErrorAction Stop
        if ($data.rows -isnot [System.Array]) { throw 'Expected a catalog with a rows array.' }
        if ($text -match '(?i)"(token|access_token|password|sessionCookie|cookie|api[_-]?key|authorization)"\s*:' -or
            $text -match '(?i)https?://[^/"\s]*@|https?://[^"\s]*[?#]') {
            throw 'Use public media URLs without credentials, tokens, queries or fragments.'
        }
        [IO.File]::WriteAllText((Join-Path $stage 'assets/library.json'), $text, $utf8)
        [IO.File]::WriteAllText((Join-Path $stage 'assets/start.json'), '{"mode":"package"}', $utf8)
        if ($MediaDirectory) {
            $dir = Get-Item -LiteralPath $MediaDirectory
            if (-not $dir.PSIsContainer) { throw 'Expected a folder of authorized public media.' }
            $out = New-Item -ItemType Directory -Path (Join-Path $stage 'assets/media')
            foreach ($file in Get-ChildItem -LiteralPath $dir.FullName -File) {
                if (($file.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -or
                    $file.Name -notmatch '^[a-zA-Z0-9_-][a-zA-Z0-9_ .-]*\.(mp4|vtt|jpg|jpeg|webp|png)$') {
                    throw 'Only plain MP4, WebVTT, JPG, PNG or WebP files with simple names belong in the media folder.'
                }
                Copy-Item -LiteralPath $file.FullName -Destination $out.FullName
            }
        }
    } else {
        foreach ($name in @('start.json','catalog.json','bunny.jpg','dream.jpg','sintel.jpg',
                             'signal.jpg','harbor.jpg','flower.mp4','flower-360.mp4','flower.vtt')) {
            Copy-Item -LiteralPath (Join-Path $ProjectRoot "assets/$name") -Destination (Join-Path $stage 'assets')
        }
        $pocDir = Join-Path $ProjectRoot 'assets/poc'
        if (Test-Path -LiteralPath $pocDir -PathType Container) {
            Copy-Item -LiteralPath $pocDir -Destination (Join-Path $stage 'assets/poc') -Recurse
        }
    }
    $mouseValue = Set-StagedMouseSupport -StageRoot $stage -MouseMode $MouseMode
    Write-Host "Staged pointing-device-support: $mouseValue" -ForegroundColor Cyan
    # File-based runtimes can deny local XHR. Include inert data only, with no executable script.
    $embedded = @{}
    $assetsPath = Join-Path $stage 'assets'
    $captionBytes = 0
    foreach ($file in Get-ChildItem -LiteralPath $assetsPath -Recurse -File) {
        $key = 'assets/' + $file.FullName.Substring($assetsPath.Length + 1).Replace('\','/')
        if ($file.Extension -eq '.json') {
            $embedded[$key] = [IO.File]::ReadAllText($file.FullName)
        } elseif ($file.Extension -eq '.vtt') {
            $captionBytes += $file.Length
            if ($captionBytes -gt 2097152) { throw 'Use HTTPS for subtitle files larger than 2 MiB combined.' }
            $embedded[$key] = [Convert]::ToBase64String([IO.File]::ReadAllBytes($file.FullName))
        }
    }
    $json = ($embedded | ConvertTo-Json -Compress).Replace('<', '\u003c')
    $htmlPath = Join-Path $stage 'index.html'
    $html = [IO.File]::ReadAllText($htmlPath)
    $block = '<script type="application/json" id="package-data">' + $json + '</script>'
    [IO.File]::WriteAllText($htmlPath, $html.Replace('<!-- package-data -->', $block), $utf8)
    $webArgs = @('build-web')
    if ($Optimize) { $webArgs += '--optimize' }
    $webArgs += @('--',$stage)
    & $TizenCli @webArgs
    if ($LASTEXITCODE -ne 0) { throw "build-web failed with exit $LASTEXITCODE" }
    $outPath = Join-Path $stage '.buildResult'
    foreach ($name in @('config.xml','index.html','assets/start.json','js/app.js','css/main.css')) {
        if (-not (Test-Path -LiteralPath (Join-Path $outPath $name))) { throw "Missing runtime file $name" }
    }
    # Only the generated output directory is replaced, after a successful build.
    if (Test-Path -LiteralPath $BuildResult) {
        $old = Get-Item -Force -LiteralPath $BuildResult
        if (-not $old.PSIsContainer -or ($old.Attributes -band [System.IO.FileAttributes]::ReparsePoint)) {
            throw 'Unsafe output path. Expected a regular .buildResult directory.'
        }
        Remove-Item -Recurse -Force -LiteralPath $BuildResult
    }
    Copy-Item -LiteralPath $outPath -Destination $BuildResult -Recurse -Force
    $builtMouse = Get-BuildMouseSupport -BuildResult $BuildResult
    if ($builtMouse -ne $mouseValue) { throw "Built config.xml has pointing-device-support=$builtMouse, expected $mouseValue." }
    $builtScript = [IO.File]::ReadAllText((Join-Path $BuildResult 'js\config.js'))
    if ($builtScript -notmatch ("POINTING_DEVICE_SUPPORT:\s*'" + [regex]::Escape($mouseValue) + "'")) {
        throw 'Built js/config.js does not match the staged mouse configuration.'
    }
    Write-Host "[OK] Web build output: $BuildResult ($MouseMode)" -ForegroundColor Green
} finally {
    if ($stage) { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
    $afterConfig = (Get-FileHash -Algorithm SHA256 -LiteralPath $sourceConfig).Hash
    $afterScript = (Get-FileHash -Algorithm SHA256 -LiteralPath $sourceScript).Hash
    if ($afterConfig -ne $sourceConfigHash -or $afterScript -ne $sourceScriptHash) {
        throw 'Source config.xml or js/config.js changed during the build. The mouse override must stay in the temporary stage.'
    }
}
