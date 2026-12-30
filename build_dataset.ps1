$ErrorActionPreference = "Stop"
$baseDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$dataDir = Join-Path $baseDir "data"

function Format-Year([int]$y) {
  if ($y -lt 0) { return "$([Math]::Abs($y)) BC" }
  if ($y -gt 0 -and $y -lt 1000) { return "$y AD" }
  return "$y"
}

function Normalize-Title([string]$t) {
  return (($t.ToLowerInvariant() -replace '[^a-z0-9]+', ' ').Trim())
}

$raw = New-Object System.Collections.Generic.List[object]
for ($i = 1; $i -le 5; $i++) {
  $p = Join-Path $dataDir "era$i.json"
  $jsonText = [System.IO.File]::ReadAllText($p, [System.Text.Encoding]::UTF8)
  $items = $jsonText | ConvertFrom-Json
  Write-Output ("era$i.json: " + $items.Count + " raw items")
  foreach ($it in $items) {
    $raw.Add($it)
  }
}

$seen = New-Object 'System.Collections.Generic.HashSet[string]'
$cleaned = New-Object System.Collections.Generic.List[object]

foreach ($item in $raw) {
  $title = ([string]$item.title).Trim()
  $summary = ([string]$item.summary).Trim()
  $category = ([string]$item.category).Trim()
  $etype = ([string]$item.type).Trim().ToLowerInvariant()
  if ($etype -ne "invention" -and $etype -ne "event") {
    if ($category.ToLowerInvariant().Contains("invention")) { $etype = "invention" } else { $etype = "event" }
  }
  $year = [int]$item.year
  if ($year -lt -2000 -or $year -gt 2026 -or $year -eq 0) { continue }
  if ([string]::IsNullOrWhiteSpace($title) -or [string]::IsNullOrWhiteSpace($summary)) { continue }

  $key = Normalize-Title $title
  if ($seen.Contains($key)) { continue }
  [void]$seen.Add($key)

  $cleaned.Add([PSCustomObject]@{
    id       = 0
    title    = $title
    year     = $year
    type     = $etype
    category = $category
    summary  = $summary
  })
}

Write-Output ("Total unique valid items: " + $cleaned.Count)
if ($cleaned.Count -lt 1000) {
  throw "Need at least 1000 unique valid items, got $($cleaned.Count)"
}

$sorted = $cleaned | Sort-Object -Property @{Expression="year"; Ascending=$true}, @{Expression="title"; Ascending=$true}
$list = New-Object System.Collections.Generic.List[object]
foreach ($s in $sorted) { $list.Add($s) }

if ($list.Count -gt 1000) {
  $excess = $list.Count - 1000
  $n = $list.Count
  $drop = New-Object 'System.Collections.Generic.HashSet[int]'
  for ($k = 0; $k -lt $excess; $k++) {
    $idx = 1 + [int][Math]::Floor((($k + 0.5) * ($n - 2)) / $excess)
    while ($drop.Contains($idx) -or $list[$idx].year -eq -2000 -or $list[$idx].year -eq 2026) {
      $idx = ($idx + 1) % ($n - 1)
      if ($idx -eq 0) { $idx = 1 }
    }
    [void]$drop.Add($idx)
  }
  $final = New-Object System.Collections.Generic.List[object]
  for ($i = 0; $i -lt $list.Count; $i++) {
    if (-not $drop.Contains($i)) { $final.Add($list[$i]) }
  }
  $list = $final
}

if ($list.Count -ne 1000) {
  throw "Expected 1000 items, got $($list.Count)"
}

for ($i = 0; $i -lt $list.Count; $i++) {
  $list[$i].id = $i + 1
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

# Write events.json
$jsonOut = $list | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText((Join-Path $dataDir "events.json"), $jsonOut, $utf8NoBom)

# Write events.js (compact)
$jsonCompact = $list | ConvertTo-Json -Depth 4 -Compress
$jsOut = "// Auto-generated dataset: 1,000 Major Historic Events & Inventions (2000 BC - 2026)`nwindow.HISTORY_EVENTS = $jsonCompact;`n"
[System.IO.File]::WriteAllText((Join-Path $dataDir "events.js"), $jsOut, $utf8NoBom)

# Write EVENTS_1000.md
$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine("# 1,000 Major Historic Events & Inventions (2000 BC - 2026)")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("| # | Year | Event / Invention | Type | Category |")
[void]$sb.AppendLine("|---:|---:|---|---|---|")
foreach ($c in $list) {
  $safeTitle = $c.title.Replace("|", "\|")
  $safeCat = $c.category.Replace("|", "\|")
  $typeLabel = if ($c.type -eq "invention") { "Invention" } else { "Event" }
  [void]$sb.AppendLine("| $($c.id) | $(Format-Year $c.year) | $safeTitle | $typeLabel | $safeCat |")
}
[void]$sb.AppendLine("")
[System.IO.File]::WriteAllText((Join-Path $baseDir "EVENTS_1000.md"), $sb.ToString(), $utf8NoBom)

$minY = ($list | Measure-Object -Property year -Minimum).Minimum
$maxY = ($list | Measure-Object -Property year -Maximum).Maximum
$invCount = ($list | Where-Object { $_.type -eq "invention" }).Count
$evtCount = ($list | Where-Object { $_.type -eq "event" }).Count

Write-Output "Final count: $($list.Count)"
Write-Output "Year range: $(Format-Year $minY) ($minY) to $(Format-Year $maxY) ($maxY)"
Write-Output "Inventions: $invCount | Historic Events: $evtCount"
