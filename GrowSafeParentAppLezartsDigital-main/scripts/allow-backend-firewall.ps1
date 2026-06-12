# Run this script as Administrator once to allow phone access to the backend.
# Right-click PowerShell -> Run as administrator, then:
#   Set-ExecutionPolicy -Scope Process Bypass
#   & ".\scripts\allow-backend-firewall.ps1"

$ruleName = "GrowSafe Backend 5008"

$existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
if ($existing) {
  Write-Host "Firewall rule '$ruleName' already exists."
} else {
  New-NetFirewallRule `
    -DisplayName $ruleName `
    -Direction Inbound `
    -Protocol TCP `
    -LocalPort 5008 `
    -Action Allow `
    -Profile Private, Domain
  Write-Host "Firewall rule '$ruleName' created."
}

Write-Host "Backend should now be reachable at http://10.184.65.181:5008 from your phone."
