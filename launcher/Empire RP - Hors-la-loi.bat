<# :
@echo off
title EMPIRE RP // RESEAU H.L
mode con: cols=104 lines=42
powershell -NoProfile -ExecutionPolicy Bypass -Command "iex ((Get-Content -LiteralPath '%~f0' -Encoding UTF8) -join [char]10)"
exit /b
#>
# ============================================================================
#  Lanceur Empire RP - Hors-la-loi
#  Animation de démarrage, connexion au compte (mot de passe vérifié par le serveur),
#  puis ouverture du panel déjà connecté via un code à usage unique.
# ============================================================================
$SITE  = 'https://nezix291-oss.github.io/empire-rp/'
$API   = 'AIzaSyCWz0rC7SLErFOrCW_bjpSjm128scgSROw'
$DBURL = 'https://empire-rp-f2808-default-rtdb.europe-west1.firebasedatabase.app'
$HL_ROLES = @('Hors-la-loi', 'Chef métiers Hors-la-loi')
$SAVE = Join-Path $env:APPDATA 'EmpireRP\hl-compte.txt'
$S = @{}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Host.UI.RawUI.WindowTitle = 'EMPIRE RP // RESEAU H.L'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
try { $Host.UI.RawUI.BackgroundColor = 'Black'; Clear-Host } catch {}
$RND = New-Object Random
$NOISE = '01#@$%&*+=?/\<>XHL'.ToCharArray()
$BANNER = @(
  '█   █   ███   ████    ████        █       ███         █       ███   ███',
  '█   █  █   █  █   █  █            █      █   █        █      █   █   █ ',
  '█████  █   █  ████    ███   ███   █      █████  ███   █      █   █   █ ',
  '█   █  █   █  █  █       █        █      █   █        █      █   █   █ ',
  '█   █   ███   █   █  ████         █████  █   █        █████   ███   ███'
)

# ---------- Outils d'affichage ----------
function CW { try { [Console]::WindowWidth } catch { 100 } }
function Cur($on) { try { [Console]::CursorVisible = $on } catch {} }
function At($x, $y) { try { [Console]::SetCursorPosition([Math]::Max(0, $x), [Math]::Max(0, $y)) } catch {} }
function Top { try { [Console]::CursorTop } catch { 0 } }
function W($t, $c = 'Gray', [switch]$n) { if ($n) { Write-Host $t -ForegroundColor $c -NoNewline } else { Write-Host $t -ForegroundColor $c } }
function Pad($len) { ' ' * [Math]::Max(0, [int](((CW) - $len) / 2)) }
function Center($t, $c = 'Gray') { W ((Pad $t.Length) + $t) $c }
function Wait($ms) { Start-Sleep -Milliseconds $ms }
function Type-Line($t, $c = 'Gray', $ms = 11) { foreach ($ch in $t.ToCharArray()) { W $ch $c -n; Wait $ms }; Write-Host '' }
function Noise($n) { -join (1..$n | ForEach-Object { $NOISE[$RND.Next($NOISE.Length)] }) }
function Rule($c = 'DarkGray') { W ('  ' + ('═' * ((CW) - 5))) $c }

# Bannière qui se « déchiffre » de gauche à droite, puis un balayage lumineux.
function Decrypt-Banner {
  $w = $BANNER[0].Length; $p = Pad $w; $top = Top; $frames = 30
  for ($f = 0; $f -le $frames; $f++) {
    $rev = [int]($w * $f / $frames)
    for ($i = 0; $i -lt $BANNER.Count; $i++) {
      At 0 ($top + $i); $l = $BANNER[$i]
      $tail = -join ($l.Substring($rev).ToCharArray() | ForEach-Object { if ($_ -ne ' ') { $NOISE[$RND.Next($NOISE.Length)] } elseif ($RND.Next(14) -eq 0) { $NOISE[$RND.Next($NOISE.Length)] } else { ' ' } })
      W $p -n; W $l.Substring(0, $rev) 'Red' -n; W $tail 'DarkRed'
    }
    Wait 26
  }
  for ($i = 0; $i -lt $BANNER.Count; $i++) { At 0 ($top + $i); W ($p + $BANNER[$i]) 'White'; Wait 35; At 0 ($top + $i); W ($p + $BANNER[$i]) 'Red' }
  At 0 ($top + $BANNER.Count)
}
function Show-Banner($c = 'Red') { foreach ($l in $BANNER) { W ((Pad $l.Length) + $l) $c } }
function Header { Clear-Host; Write-Host ''; Show-Banner; Center 'E M P I R E   R P   //   R E S E A U   C R Y P T E' 'DarkGray'; Write-Host '' }

# Ligne de démarrage : roue qui tourne puis [ OK ].
function Step($text, $frames = 9) {
  $y = Top; $spin = '|/-\'.ToCharArray()
  for ($i = 0; $i -lt $frames; $i++) { At 0 $y; W '   [ ' 'DarkGray' -n; W $spin[$i % 4] 'Red' -n; W ' ] ' 'DarkGray' -n; W $text 'Gray'; Wait 55 }
  At 0 $y; W '   [' 'DarkGray' -n; W 'OK' 'Green' -n; W '] ' 'DarkGray' -n; W $text 'Gray'
}
# Barre de progression qui se remplit sur place, avec pourcentage.
function Progress($label, $len = 42, $ms = 22) {
  $y = Top
  for ($i = 0; $i -le $len; $i++) {
    At 0 $y; W "   $label " 'Gray' -n; W '[' 'DarkRed' -n; W ('█' * $i) 'Red' -n; W ('░' * ($len - $i)) 'DarkGray' -n; W '] ' 'DarkRed' -n
    W ("{0,3}%" -f [int](100 * $i / $len)) 'White'; Wait $ms
  }
}
function Hex($lines = 4) { for ($i = 0; $i -lt $lines; $i++) { W ('   ' + (-join (1..16 | ForEach-Object { '{0:X2} ' -f $RND.Next(256) })) + ' ' + (Noise 16)) 'DarkGray'; Wait 45 } }
function Rain($frames = 16) {
  $w = (CW) - 1
  for ($f = 0; $f -lt $frames; $f++) {
    $line = -join (1..$w | ForEach-Object { if ($RND.Next(4) -eq 0) { $NOISE[$RND.Next($NOISE.Length)] } else { ' ' } })
    W $line ($(if ($RND.Next(3) -eq 0) { 'Red' } else { 'DarkRed' })); Wait 30
  }
}
function Flash($text, $c = 'Green') {
  $y = Top
  for ($i = 0; $i -lt 4; $i++) { At 0 $y; Center $text 'White'; Wait 70; At 0 $y; Center $text $c; Wait 90 }
}

# ---------- Animation de lancement ----------
function Intro {
  Cur $false; Clear-Host; Rain 20; Clear-Host; Write-Host ''
  Center 'EMPIRE RP :: TERMINAL H.L  v2.6' 'DarkRed'; Rule 'DarkRed'; Write-Host ''
  Step 'Initialisation du noyau'
  Step 'Montage du volume chiffré'
  Step 'Connexion au réseau H.L'
  Step 'Contournement du pare-feu NYPD' 12
  Step 'Brouillage de la position GPS'
  Write-Host ''; Hex 5; Write-Host ''
  Progress 'DECHIFFREMENT'
  Wait 250; Clear-Host; Write-Host ''; Write-Host ''
  Decrypt-Banner
  Write-Host ''; W (Pad 51) -n; Type-Line 'E M P I R E   R P   //   R E S E A U   C R Y P T E' 'DarkGray' 8
  Wait 700
}

# ---------- Serveur ----------
function KeyOf($p) { ($p.Trim().ToLower()) -replace '[.#$\[\]/\s]+', '_' }
function Api($path, $body) {
  $json = $body | ConvertTo-Json -Depth 5
  Invoke-RestMethod -Method Post -Uri "https://identitytoolkit.googleapis.com/v1/$($path)?key=$API" -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($json))
}
function SignIn($email, $pw) { Api 'accounts:signInWithPassword' @{ email = $email; password = $pw; returnSecureToken = $true } }
function DbPatch($path, $data, $tok) {
  $json = $data | ConvertTo-Json -Depth 5
  Invoke-RestMethod -Method Patch -Uri "$DBURL/$path.json?auth=$tok" -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($json)) | Out-Null
}
function Read-Secret($label) {
  W "   $label > " 'Red' -n; Cur $true
  $sec = Read-Host -AsSecureString; Cur $false
  [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
}
function Load-Saved { try { if (Test-Path -LiteralPath $SAVE) { $p = (Get-Content -LiteralPath $SAVE -Encoding UTF8 -Raw).Trim() -split '\|', 2; if ($p[0]) { return @{ key = $p[0]; name = $p[1] } } } } catch {}; $null }
function Save-Account { try { New-Item -ItemType Directory -Force (Split-Path $SAVE) | Out-Null; Set-Content -LiteralPath $SAVE -Value "$($S.key)|$($S.name)" -Encoding UTF8 } catch {} }
function Forget-Account { try { Remove-Item -LiteralPath $SAVE -ErrorAction Stop } catch {} }
function Refused($why) { Write-Host ''; Flash "[ ACCES REFUSE ]  $why" 'Red'; Wait 900 }

# ---------- Connexion : le compte est retenu sur ce PC, ensuite seul le mot de passe est demandé ----------
function Login {
  for ($try = 1; $try -le 3; $try++) {
    Header; Center '[ IDENTIFICATION REQUISE ]' 'White'; Write-Host ''
    $saved = Load-Saved
    if ($saved) {
      W '   Compte       : ' 'DarkGray' -n; W "$($saved.name)" 'White' -n; W '   (laisse vide pour changer de compte)' 'DarkGray'
      $key = $saved.key
      $pw = Read-Secret 'Mot de passe'
      if (-not $pw) { Forget-Account; $try--; continue }
    } else {
      W '   Première connexion sur ce PC : ton pseudo est demandé une seule fois.' 'DarkGray'; Write-Host ''
      W '   Pseudo       > ' 'Red' -n; Cur $true; $pseudo = Read-Host; Cur $false
      $key = KeyOf $pseudo
      $pw = Read-Secret 'Mot de passe'
    }
    Write-Host ''
    if (-not $key -or -not $pw) { Refused 'champs vides'; continue }
    Step 'Analyse de l''empreinte' 10
    try { $acc = Invoke-RestMethod -Uri "$DBURL/accounts/$key.json" } catch { $acc = $null }
    $tok = $null
    if ($acc -and $acc.email) { try { $tok = SignIn $acc.email $pw } catch { $tok = $null } }
    if (-not $tok) { Refused 'mot de passe incorrect'; continue }
    try { $u = Invoke-RestMethod -Uri "$DBURL/users/$key.json?auth=$($tok.idToken)" } catch { $u = $null }
    if (-not $u) { Refused 'compte introuvable'; continue }
    if ($u.banned) { Refused 'compte suspendu'; return $false }
    $roles = @($u.roles)
    if (-not ($roles | Where-Object { $HL_ROLES -contains $_ }) -and -not $u.isAdmin) { Forget-Account; Refused 'tu ne fais pas partie de la H.L'; return $false }
    $S.key = $key; $S.email = $acc.email; $S.pw = $pw; $S.tok = $tok; $S.user = $u
    $S.name = ("$($u.prenom) $($u.nom)").Trim(); if (-not $S.name) { $S.name = $key }
    Save-Account
    Step 'Déchiffrement du profil' 8
    Write-Host ''; Flash "[ ACCES AUTORISE ]  Bienvenue, $($S.name)" 'Green'; Wait 700
    if ($u.mustChange) {
      Write-Host ''; W '   Ton mot de passe est provisoire : choisis-en un nouveau maintenant.' 'Yellow'; Wait 900
      while (-not (Change-Password $true)) {}
    }
    return $true
  }
  Write-Host ''; W '   [X] Trop de tentatives. Connexion coupée.' 'Red'; Wait 1500
  return $false
}

# ---------- Changer le mot de passe (le vrai, celui du compte) ----------
function Change-Password($forced = $false) {
  Header; Center '[ CHANGEMENT DU MOT DE PASSE ]' 'White'; Write-Host ''
  if (-not $forced) { W '   Laisse vide pour annuler.' 'DarkGray'; Write-Host '' }
  $a = Read-Secret 'Nouveau mot de passe   '
  if (-not $a) { if ($forced) { W '   [X] Obligatoire.' 'Red'; Wait 900; return $false } else { return $true } }
  if ($a.Length -lt 6) { W '   [X] 6 caractères minimum.' 'Red'; Wait 1200; return $false }
  $b = Read-Secret 'Confirme le mot de passe'
  if ($a -ne $b) { W '   [X] Les deux mots de passe ne correspondent pas.' 'Red'; Wait 1200; return $false }
  Write-Host ''
  try {
    $tok = SignIn $S.email $S.pw
    $r = Api 'accounts:update' @{ idToken = $tok.idToken; password = $a; returnSecureToken = $true }
    $S.pw = $a
    $t = $r.idToken
    try { DbPatch "users/$($S.key)" @{ mustChange = $false } $t } catch {}
    try { DbPatch "vault/$($S.key)" @{ pw = $null; ts = $null; by = $null } $t } catch {}
    if ($S.user.requestCode) { try { DbPatch "requests/id/$($S.user.requestCode)" @{ tempPassword = $null } $t } catch {} }
    Step 'Chiffrement du nouveau mot de passe' 10
    Progress 'MISE A JOUR' 30 15
    Write-Host ''; Flash '[ MOT DE PASSE CHANGE ]' 'Green'; Wait 900
    return $true
  } catch {
    W '   [X] Impossible de changer le mot de passe pour le moment.' 'Red'; Wait 1500; return $false
  }
}

# ---------- Ouverture du panel, déjà connecté ----------
function New-Handoff($destName) {
  $tok = SignIn $S.email $S.pw
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  $abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.ToCharArray()
  $cb = New-Object byte[] 32; $rng.GetBytes($cb); $code = -join ($cb | ForEach-Object { $abc[$_ % 62] })
  $pb = [Text.Encoding]::UTF8.GetBytes($S.pw); $len = [Math]::Max(64, $pb.Length)
  $pad = New-Object byte[] $len; $rng.GetBytes($pad)
  $cip = New-Object byte[] $len; for ($i = 0; $i -lt $len; $i++) { $b = 0; if ($i -lt $pb.Length) { $b = $pb[$i] }; $cip[$i] = $b -bxor $pad[$i] }
  $u64 = ([Convert]::ToBase64String($pad)).TrimEnd('=').Replace('+', '-').Replace('/', '_')
  $body = @{ uid = $tok.localId; k = $S.key; p = [Convert]::ToBase64String($cip); ts = @{ '.sv' = 'timestamp' } } | ConvertTo-Json
  Invoke-RestMethod -Method Put -Uri "$DBURL/handoff/$code.json?auth=$($tok.idToken)" -ContentType 'application/json' -Body $body | Out-Null
  "$($SITE)#/hl/$code.$u64/$destName"
}
function Launch($dest, $label) {
  Header; Center "[ OUVERTURE : $label ]" 'White'; Write-Host ''
  Step 'Ouverture du tunnel sécurisé'
  try { $url = New-Handoff $dest } catch { W '   [X] Connexion au serveur impossible.' 'Red'; Wait 1500; return }
  Step 'Génération du code à usage unique'
  Step 'Chiffrement de la session'
  Write-Host ''; Progress 'CONNEXION' 36 14
  Write-Host ''; Flash "[ ACCES OUVERT ]  Bienvenue dans l'ombre." 'Green'
  Start-Process $url
  Wait 900
}

# ---------- Menu ----------
function Menu {
  while ($true) {
    Header; Rule; Center '[ ACCES AUTORISE : ORGANISATION H.L ]' 'White'; Rule; Write-Host ''
    $items = @('Ouvrir le panel', 'Canal crypté #hors-la-loi', 'Hiérarchie H.L', 'Changer mon mot de passe', 'Changer de compte', 'Quitter')
    for ($i = 0; $i -lt $items.Count; $i++) { W "        [$($i + 1)]  " 'Red' -n; W $items[$i] 'White' }
    Write-Host ''; W "        Connecté : $($S.name)" 'DarkGray'; Write-Host ''
    W '   root@hors-la-loi' 'Red' -n; W ':~# ' 'White' -n; Cur $true
    $c = Read-Host; Cur $false
    switch ("$c".Trim()) {
      '1' { Launch 'panel' 'PANEL' }
      '2' { Launch 'canal' 'CANAL CRYPTE' }
      '3' { Launch 'hierarchie' 'HIERARCHIE H.L' }
      '4' { [void](Change-Password) }
      '5' { Forget-Account; if (-not (Login)) { return } }
      '6' { return }
      default { W '   [X] Commande inconnue.' 'Red'; Wait 700 }
    }
  }
}
function Bye {
  Clear-Host; Write-Host ''
  Step 'Effacement des traces'
  Step 'Déconnexion du réseau H.L'
  Write-Host ''; Rain 12; Write-Host ''; Center '[ FIN DE TRANSMISSION ]' 'Red'; Wait 900
}

if ($env:HL_TEST) { Show-Banner; return }
Intro
if (Login) { Menu }
Bye
