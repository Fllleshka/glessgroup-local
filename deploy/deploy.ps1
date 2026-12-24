<#
  Обновление статического сайта local.gless.group (IIS, сайт glesslocal) до указанного коммита.
  Запускается раннером GitHub Actions из deploy.yml, можно и вручную:
    powershell -ExecutionPolicy Bypass -File .\deploy\deploy.ps1 -Commit <sha>

  Шаги:
    1. проверка, что в рабочей копии сервера нет ручных правок;
    2. переход на коммит, номер версии в файл version.txt;
    3. проверка, что сайт отдаёт страницу (если сайт в IIS ещё не создан — только файлы);
    4. если проверка не прошла — откат на прежний коммит (version.txt тоже пересчитывается).

  Итог пишется в GITHUB_OUTPUT (result = ok | no_site | rollback | rollback_failed | error,
  detail, previous, version, seconds) —
  по нему шаг «Уведомление в Telegram» собирает сообщение.
#>
param(
    [Parameter(Mandatory = $true)][string]$Commit,
    [string]$App = 'E:\glessgroup-local',
    [string]$HostName = 'local.gless.group',
    [string]$Site = 'glesslocal',
    [string]$ApiApp = 'E:\glessgroupfastapi'
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

# Первая часть версии; вторая — число коммитов
$VERSION_BASE = '1'
$Watch = [Diagnostics.Stopwatch]::StartNew()
$Previous = ''
$Version = ''

# Итог деплоя для следующих шагов GitHub Actions (вне Actions ничего не пишет)
function Write-Result($result, $detail = '') {
    if (-not $env:GITHUB_OUTPUT) { return }
    $firstLine = ($detail -split "`r?`n")[0]
    $text = "result=$result`ndetail=$firstLine`nprevious=$Previous`nversion=$Version`nseconds=$([int]$Watch.Elapsed.TotalSeconds)`n"
    [IO.File]::AppendAllText($env:GITHUB_OUTPUT, $text, (New-Object Text.UTF8Encoding $false))
}

function Step($text) { Write-Host "==> $text" }

function Invoke-Git {
    & git.exe -C $App @args
    if ($LASTEXITCODE -ne 0) { throw "git $args завершился с кодом $LASTEXITCODE" }
}

# Версия = <VERSION_BASE>.<число коммитов>. Пишем в version.txt в корне сайта (в .gitignore,
# поэтому проверка «рабочая копия чистая» его не видит) — страница показывает её внизу.
# Ошибка — только предупреждение: деплой идёт дальше
function Write-Version {
    try {
        $count = (Invoke-Git rev-list --count HEAD).Trim()
        $text = "$VERSION_BASE.$count"
        [IO.File]::WriteAllText((Join-Path $App 'version.txt'), $text, (New-Object Text.UTF8Encoding $false))
        $script:Version = $text
        Write-Host "   версия $text"
    }
    catch {
        Write-Host "::warning::Версия не записана: $($_.Exception.Message)"
        $script:Version = ''
    }
}

# Коммиты этого репозитория — в базу API, для блока «Работа над системой» на дашборде.
# Ошибка — только предупреждение: сайт уже обновлён
function Save-CommitHistory {
    try {
        Push-Location -Path $ApiApp
        try {
            & (Join-Path $ApiApp '.venv\Scripts\python.exe') -m deploy.record_commits --repo glessgroup-local --path $App
            if ($LASTEXITCODE -ne 0) { throw "record_commits завершился с кодом $LASTEXITCODE" }
        }
        finally { Pop-Location }
    }
    catch {
        Write-Host "::warning::Коммиты для дашборда не записаны: $($_.Exception.Message)"
    }
}

# Запрос к своему сайту по HTTPS через 127.0.0.1 — с правильным SNI
function Test-Healthy {
    for ($i = 1; $i -le 5; $i++) {
        Start-Sleep 2
        # на сервере задан HTTPS_PROXY (mihomo для Telegram) — к своему сайту ходим напрямую
        $out = & curl.exe -fsS --noproxy '*' --max-time 15 --resolve "${HostName}:443:127.0.0.1" "https://$HostName/"
        if ($LASTEXITCODE -eq 0 -and ($out | Out-String).Contains('<meta name="glessgroup-local"')) { return $true }
        Write-Host "   попытка $i — сайт пока не отвечает"
    }
    return $false
}

try {
    # 1. Рабочая копия чистая
    Step "Проверка рабочей копии $App"
    $dirty = Invoke-Git status --porcelain --untracked-files=no
    if ($dirty) { throw "В $App есть незакоммиченные правки, деплой остановлен:`n$dirty" }
    $Previous = (Invoke-Git rev-parse HEAD).Trim()
    Write-Host "   сейчас: $Previous"

    # 2. Новая версия
    Step "Переход на $Commit"
    Invoke-Git fetch -q --prune origin
    Invoke-Git checkout -q --force --detach $Commit
    Write-Version

    # 3. Проверка
    Import-Module WebAdministration
    # Отбор по имени через Where-Object: Get-Website -Name в части версий IIS возвращает все сайты
    if (-not (Get-Website | Where-Object { $_.Name -eq $Site })) {
        Step "Сайта $Site в IIS нет — проверять нечего"
        Save-CommitHistory
        Write-Result 'no_site' 'Сайт в IIS ещё не создан — файлы обновлены'
        exit 0
    }
    Step "Проверка https://$HostName/"
    $healthy = Test-Healthy
}
catch {
    Write-Host "::error::$($_.Exception.Message)"
    Write-Result 'error' $_.Exception.Message
    exit 1
}
if ($healthy) {
    Step "Сайт работает на $Commit"
    Save-CommitHistory
    Write-Result 'ok'
    exit 0
}

# 4. Откат
Write-Host "::error::Новая версия не прошла проверку — откат на $Previous"
try {
    Invoke-Git checkout -q --force --detach $Previous
    Write-Version
    $restored = Test-Healthy
}
catch {
    Write-Host "::error::$($_.Exception.Message)"
    $restored = $false
}
if ($restored) {
    Write-Host '   откат выполнен, старая версия отвечает'
    Write-Result 'rollback'
}
else {
    Write-Host '::error::Сайт не отвечает и после отката'
    Write-Result 'rollback_failed'
}
exit 1
