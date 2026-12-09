<# :
@echo off
title EMPIRE RP // RESEAU H.L
mode con: cols=104 lines=40
powershell -NoProfile -ExecutionPolicy Bypass -Command "iex ((Get-Content -LiteralPath '%~f0' -Encoding UTF8) -join [char]10)"
exit /b
#>
# Lanceur Empire RP - Hors-la-loi : animation de démarrage puis ouverture du panel.
$SITE = 'https://nezix291-oss.github.io/empire-rp/'
$API = 'AIzaSyCWz0rC7SLErFOrCW_bjpSjm128scgSROw'
$DBURL = 'https://empire-rp-f2808-default-rtdb.europe-west1.firebasedatabase.app'
$HL_ROLES = @('Hors-la-loi', 'Chef métiers Hors-la-loi')
$S = @{}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Host.UI.RawUI.WindowTitle = 'EMPIRE RP // RESEAU H.L'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
try { $Host.UI.RawUI.BackgroundColor = 'Black'; [Console]::CursorVisible = $false } catch {}
$BANNER = @(
  '█   █   ███   ████    ████        █       ███         █       ███   ███',
  '█   █  █   █  █   █  █            █      █   █        █      █   █   █ ',
  '█████  █   █  ████    ███   ███   █      █████  ███   █      █   █   █ ',
  '█   █  █   █  █  █       █        █      █   █        █      █   █   █ ',
  '█   █   ███   █   █  ████         █████  █   █        █████   ███   ███'
)
function CW { try { [Console]::WindowWidth } catch { 100 } }
function W($t, $c = 'Gray', [switch]$n) { if ($n) { Write-Host $t -ForegroundColor $c -NoNewline } else { Write-Host $t -ForegroundColor $c } }
function Pad { ' ' * [Math]::Max(0, [int](((CW) - $BANNER[0].Length) / 2)) }
function Type-Line($t, $c = 'Gray', $ms = 12) { foreach ($ch in $t.ToCharArray()) { W $ch $c -n; Start-Sleep -Milliseconds $ms }; Write-Host '' }
function Show-Banner($c = 'Red') { Write-Host ''; $p = Pad; foreach ($l in $BANNER) { W ($p + $l) $c }; W ((' ' * [Math]::Max(0, [int](((CW) - 30) / 2))) + 'EMPIRE RP  //  RESEAU CRYPTE') 'DarkGray' }
function Bar($len = 46, $ms = 25) {
  W '  [' 'DarkRed' -n
  for ($i = 1; $i -le $len; $i++) { W '█' 'Red' -n; Start-Sleep -Milliseconds $ms }
  W '] ' 'DarkRed' -n; W '100%' 'White'
}
function Rain($frames = 14) {
  $w = (CW) - 1; $chars = '01#$%&@HLX/\|<>'.ToCharArray(); $r = New-Object Random
  for ($f = 0; $f -lt $frames; $f++) {
    $line = -join (1..$w | ForEach-Object { if ($r.Next(4) -eq 0) { $chars[$r.Next($chars.Length)] } else { ' ' } })
    W $line ($(if ($r.Next(3) -eq 0) { 'Red' } else { 'DarkRed' })); Start-Sleep -Milliseconds 35
  }
}
function Glitch { for ($i = 0; $i -lt 4; $i++) { Clear-Host; Show-Banner 'DarkRed'; Start-Sleep -Milliseconds 70; Clear-Host; Show-Banner 'White'; Start-Sleep -Milliseconds 50; Clear-Host; Show-Banner 'Red'; Start-Sleep -Milliseconds 70 } }

function Intro {
  Clear-Host; Rain 18; Clear-Host; Write-Host ''
  foreach ($s in @('Initialisation du terminal crypté', 'Connexion au réseau H.L', 'Contournement du pare-feu NYPD', "Vérification de l'identité")) {
    W '  [*] ' 'DarkGray' -n; Type-Line $s 'Gray' 10
    W '      ' -n; foreach ($i in 1..3) { W '.' 'DarkGray' -n; Start-Sleep -Milliseconds 140 }; W ' OK' 'Green'
  }
  Write-Host ''; Bar; Start-Sleep -Milliseconds 300; Glitch
}

function KeyOf($p) { ($p.Trim().ToLower()) -replace '[.#$\[\]/\s]+', '_' }
function SignIn($email, $pw) {
  $body = @{ email = $email; password = $pw; returnSecureToken = $true } | ConvertTo-Json
  Invoke-RestMethod -Method Post -Uri "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$API" -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body))
}
function Refused($why) { Write-Host ''; W "  [X] ACCES REFUSE : $why" 'Red'; Start-Sleep -Milliseconds 1400 }
function Login {
  for ($try = 1; $try -le 3; $try++) {
    Clear-Host; Show-Banner 'Red'; Write-Host ''
    W ((' ' * [Math]::Max(0, [int](((CW) - 34) / 2))) + '[ IDENTIFICATION REQUISE ]') 'White'; Write-Host ''
    W '   Pseudo       > ' 'Red' -n; try { [Console]::CursorVisible = $true } catch {}
    $pseudo = Read-Host
    W '   Mot de passe > ' 'Red' -n
    $sec = Read-Host -AsSecureString
    try { [Console]::CursorVisible = $false } catch {}
    $pw = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
    Write-Host ''
    W '  [*] ' 'DarkGray' -n; Type-Line 'Vérification des identifiants...' 'Gray'
    $key = KeyOf $pseudo
    if (-not $key -or -not $pw) { Refused 'champs vides.'; continue }
    try { $acc = Invoke-RestMethod -Uri "$DBURL/accounts/$key.json" } catch { $acc = $null }
    if (-not $acc -or -not $acc.email) { Refused 'pseudo ou mot de passe incorrect.'; continue }
    try { $tok = SignIn $acc.email $pw } catch { Refused 'pseudo ou mot de passe incorrect.'; continue }
    try { $u = Invoke-RestMethod -Uri "$DBURL/users/$key.json?auth=$($tok.idToken)" } catch { $u = $null }
    if (-not $u) { Refused 'compte introuvable.'; continue }
    if ($u.banned) { Refused 'compte suspendu par le staff.'; return $false }
    $roles = @($u.roles)
    if (-not ($roles | Where-Object { $HL_ROLES -contains $_ }) -and -not $u.isAdmin) { Refused "tu ne fais pas partie de l'organisation H.L."; return $false }
    $S.key = $key; $S.email = $acc.email; $S.pw = $pw; $S.name = (("$($u.prenom) $($u.nom)").Trim()); if (-not $S.name) { $S.name = $pseudo }
    W '  [*] ' 'DarkGray' -n; Type-Line 'Déchiffrement du profil...' 'Gray'; Bar 30 15
    W '  [OK] ' 'Green' -n; Type-Line "ACCES AUTORISE. Bienvenue, $($S.name)." 'Green' 18
    Start-Sleep -Milliseconds 900; Glitch
    return $true
  }
  W '  [X] Trop de tentatives. Connexion coupée.' 'Red'; Start-Sleep -Milliseconds 1500
  return $false
}
function New-Handoff($destName) {
  $tok = SignIn $S.email $S.pw
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  $abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.ToCharArray()
  $cb = New-Object byte[] 32; $rng.GetBytes($cb); $code = -join ($cb | ForEach-Object { $abc[$_ % 62] })
  $pb = [Text.Encoding]::UTF8.GetBytes($S.pw); $len = [Math]::Max(64, $pb.Length)
  $pad = New-Object byte[] $len; $rng.GetBytes($pad)
  $cip = New-Object byte[] $len; for ($i = 0; $i -lt $len; $i++) { $b = 0; if ($i -lt $pb.Length) { $b = $pb[$i] }; $cip[$i] = $b -bxor $pad[$i] }
  $b64u = { param($x) ([Convert]::ToBase64String($x)).TrimEnd('=').Replace('+', '-').Replace('/', '_') }
  $body = @{ uid = $tok.localId; k = $S.key; p = [Convert]::ToBase64String($cip); ts = @{ '.sv' = 'timestamp' } } | ConvertTo-Json
  Invoke-RestMethod -Method Put -Uri "$DBURL/handoff/$code.json?auth=$($tok.idToken)" -ContentType 'application/json' -Body $body | Out-Null
  return "$($SITE)#/hl/$code.$(& $b64u $pad)/$destName"
}
function Menu {
  while ($true) {
    Clear-Host; Show-Banner 'Red'; Write-Host ''
    $line = '  ' + ('#' * ((CW) - 5))
    W $line 'DarkGray'; W ((' ' * [Math]::Max(0, [int](((CW) - 38) / 2))) + '[ ACCES AUTORISE : ORGANISATION H.L ]') 'White'; W $line 'DarkGray'; Write-Host ''
    $items = @('Ouvrir le panel', 'Canal crypté #hors-la-loi', 'Hiérarchie H.L', "Ouvrir dans l'appli Empire RP", 'Quitter')
    for ($i = 0; $i -lt $items.Count; $i++) { W "       [$($i + 1)]  " 'Red' -n; W $items[$i] 'White' }
    Write-Host ''; W "       Connecté : $($S.name)" 'DarkGray'
    Write-Host ''; W '   root@hors-la-loi' 'Red' -n; W ':~# ' 'White' -n
    try { [Console]::CursorVisible = $true } catch {}
    $c = Read-Host
    try { [Console]::CursorVisible = $false } catch {}
    switch ($c.Trim()) {
      '1' { Launch 'panel' }
      '2' { Launch 'canal' }
      '3' { Launch 'hierarchie' }
      '4' { App }
      '5' { Bye; return }
      default { W '   [X] Commande inconnue.' 'Red'; Start-Sleep -Milliseconds 700 }
    }
  }
}
function Launch($dest) {
  Clear-Host; Write-Host ''
  W '  [*] ' 'DarkGray' -n; Type-Line 'Ouverture du tunnel sécurisé...' 'Gray'
  W '  [*] ' 'DarkGray' -n; Type-Line 'Chiffrement de la session...' 'Gray'
  try { $url = New-Handoff $dest } catch { W '  [X] Connexion au serveur impossible.' 'Red'; Start-Sleep -Milliseconds 1500; return }
  Bar 36 18
  W '  [OK] ' 'Green' -n; Type-Line "Accès ouvert. Bienvenue dans l'ombre." 'Green' 18
  Start-Process $url
  Start-Sleep -Milliseconds 1300
}
function App {
  $exe = @("$env:USERPROFILE\OneDrive\Desktop\Empire RP.exe", "$env:USERPROFILE\Desktop\Empire RP.exe") | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
  if (-not $exe) { W '   [X] Appli Empire RP introuvable sur le bureau : ouverture dans le navigateur.' 'Red'; Start-Sleep -Milliseconds 1200; Launch 'panel'; return }
  Clear-Host; Write-Host ''; W '  [*] ' 'DarkGray' -n; Type-Line "Lancement de l'appli Empire RP..." 'Gray'; Bar 30 15
  Start-Process -FilePath $exe; Start-Sleep -Milliseconds 1000
}
function Bye {
  Clear-Host; Write-Host ''
  W '  [*] ' 'DarkGray' -n; Type-Line 'Effacement des traces...' 'Gray'
  W '  [*] ' 'DarkGray' -n; Type-Line 'Déconnexion du réseau H.L...' 'Gray'
  Rain 10; W '  [ FIN DE TRANSMISSION ]' 'Red'; Start-Sleep -Milliseconds 800
}
if ($env:HL_TEST) { Show-Banner; return }
Intro
if (Login) { Menu } else { Bye }
