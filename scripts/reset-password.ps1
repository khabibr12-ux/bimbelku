$ErrorActionPreference = 'Stop'

function ConvertTo-PlainText([System.Security.SecureString]$Value) {
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  }
}

$username = $null
$password = $null
$confirmation = $null
$payload = $null
$securePassword = $null
$secureConfirmation = $null
$originalOutputEncoding = $OutputEncoding
$projectRoot = Split-Path $PSScriptRoot -Parent
$locationPushed = $false

try {
  $username = (Read-Host 'Username akun').Trim()
  if (-not $username) {
    throw 'Username tidak boleh kosong.'
  }

  $securePassword = Read-Host 'Masukkan kata sandi baru (12–128 karakter)' -AsSecureString
  $secureConfirmation = Read-Host 'Ulangi kata sandi baru' -AsSecureString
  $password = ConvertTo-PlainText $securePassword
  $confirmation = ConvertTo-PlainText $secureConfirmation

  if ($password.Length -lt 12 -or $password.Length -gt 128) {
    throw 'Kata sandi harus memiliki 12–128 karakter.'
  }
  if ($password -cne $confirmation) {
    throw 'Konfirmasi kata sandi tidak sama.'
  }

  $payload = @{ username = $username; password = $password } | ConvertTo-Json -Compress
  $OutputEncoding = New-Object -TypeName System.Text.UTF8Encoding -ArgumentList $false
  Push-Location $projectRoot
  $locationPushed = $true
  try {
    $tsx = Join-Path $projectRoot 'node_modules\.bin\tsx.cmd'
    if (-not (Test-Path -LiteralPath $tsx)) {
      throw 'Dependency tsx tidak ditemukan. Jalankan npm install terlebih dahulu.'
    }

    $payload | & $tsx (Join-Path $PSScriptRoot 'reset-password.ts')
    if ($LASTEXITCODE -ne 0) {
      throw 'Reset gagal. Periksa username dan koneksi database.'
    }
  } finally {
    if ($locationPushed) { Pop-Location }
  }
} finally {
  if ($securePassword) { $securePassword.Dispose() }
  if ($secureConfirmation) { $secureConfirmation.Dispose() }
  $username = $null
  $password = $null
  $confirmation = $null
  $payload = $null
  $OutputEncoding = $originalOutputEncoding
}
