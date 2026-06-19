$ids = Get-Content "all_vod_ids.txt"
$total = $ids.Count
$count = 0

# Ensure the chats directory exists
if (-not (Test-Path "chats")) {
    New-Item -ItemType Directory -Path "chats" | Out-Null
}

foreach ($rawId in $ids) {
    $count++
    # yt-dlp outputs IDs with a 'v' prefix (e.g., v2798775429). Remove it.
    $id = $rawId -replace '^v', ''
    
    if ([string]::IsNullOrWhiteSpace($id)) {
        continue
    }

    $outputFile = "chats\chat_v${id}.txt"
    if (Test-Path $outputFile) {
        Write-Host "[$count/$total] Skipping $id, file already exists."
        continue
    }
    Write-Host "[$count/$total] Downloading chat for $id..."
    .\bin\TwitchDownloaderCLI.exe chatdownload --id $id --output $outputFile
}
Write-Host "All downloads completed!"
