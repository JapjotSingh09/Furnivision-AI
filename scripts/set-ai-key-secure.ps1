# Sets the Supabase AI_API_KEY secret from visible console input.
# The value is visible while you type it, but the script never echoes, logs,
# writes, or commits the key. Only length/character-class metadata is reported.
# Usage: powershell -ExecutionPolicy Bypass -File scripts\set-ai-key-secure.ps1

$ErrorActionPreference = 'Stop'

try {
    $plain = (Read-Host -Prompt 'Paste Gemini API key').Trim()

    if ($plain.Length -lt 20) {
        throw 'Refusing to set AI_API_KEY: value is too short to be an API key.'
    }
    if ($plain -notmatch '^[!-~]+$') {
        throw 'Refusing to set AI_API_KEY: value contains whitespace, control, or non-ASCII characters.'
    }

    $keyLength = $plain.Length

    & npx supabase secrets set "AI_API_KEY=$plain"
    if ($LASTEXITCODE -ne 0) { throw 'Supabase CLI failed to set the secret.' }

    # Clear the value immediately after the CLI call completes.
    $plain = $null

    # Report metadata only — never the value itself.
    Write-Output "AI_API_KEY updated. Length: $keyLength. Characters: printable ASCII only."
}
finally {
    $plain = $null
}
