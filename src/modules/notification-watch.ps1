# =============================================================================
# MeNotch: Native Windows UserNotificationListener Daemon
# Listens to real-time Windows system & app toast notifications via WinRT
# =============================================================================
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.UI.Notifications.Management.UserNotificationListener, Windows.UI.Notifications, ContentType = WindowsRuntime]
[void][Windows.UI.Notifications.NotificationKinds, Windows.UI.Notifications, ContentType = WindowsRuntime]
[void][Windows.UI.Notifications.UserNotification, Windows.UI.Notifications, ContentType = WindowsRuntime]
[void][Windows.UI.Notifications.KnownNotificationBindings, Windows.UI.Notifications, ContentType = WindowsRuntime]

$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { 
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.IsGenericMethodDefinition 
})[0]

$userNotifType = [Windows.UI.Notifications.UserNotification]
$listType = [System.Collections.Generic.IReadOnlyList[object]].GetGenericTypeDefinition().MakeGenericType(@($userNotifType))

function Await($op, [Type]$type) {
    try {
        $m = $asTask.MakeGenericMethod($type)
        $t = $m.Invoke($null, @($op))
        [void]$t.Wait(3000)
        if ($t.IsCompleted) { return $t.Result }
    } catch {}
    return $null
}

$listener = [Windows.UI.Notifications.Management.UserNotificationListener]::Current
$status = $listener.GetAccessStatus()
if ($status -ne 'Allowed') {
    try {
        $reqOp = $listener.RequestAccessAsync()
        $reqTask = $asTask.MakeGenericMethod([Windows.UI.Notifications.Management.UserNotificationListenerAccessStatus]).Invoke($null, @($reqOp))
        [void]$reqTask.Wait(4000)
        $status = $reqTask.Result
    } catch {}
}

if ($status -ne 'Allowed') {
    [Console]::Out.WriteLine('{"type":"access_denied","status":"' + $status.ToString() + '"}')
    [Console]::Out.Flush()
    exit 0
}

$seen = @{}
$script:watchStartupTime = [DateTime]::UtcNow
$script:startupGraceEnd = $script:watchStartupTime.AddSeconds(5)
# Seed initial notifications so we don't spam backlog on initial launch
try {
    $initial = Await ($listener.GetNotificationsAsync([Windows.UI.Notifications.NotificationKinds]::Toast)) $listType
    if ($initial) {
        foreach ($n in $initial) {
            $seen[$n.Id] = $true
        }
    }
} catch {}

[Console]::Out.WriteLine('{"type":"ready"}')
[Console]::Out.Flush()

while ($true) {
    Start-Sleep -Milliseconds 1000
    try {
        $notifs = Await ($listener.GetNotificationsAsync([Windows.UI.Notifications.NotificationKinds]::Toast)) $listType
        if ($notifs) {
            foreach ($n in $notifs) {
                if ($seen.ContainsKey($n.Id)) { continue }
                $seen[$n.Id] = $true

                # Suppress any backlog/pending toasts during startup grace period or created before launch
                if ([DateTime]::UtcNow -lt $script:startupGraceEnd) { continue }
                try {
                    if ($n.CreationTime -and $n.CreationTime.UtcDateTime -le $script:watchStartupTime) {
                        continue
                    }
                } catch {
                    continue
                }

                $app = ""
                try { $app = $n.AppInfo.DisplayInfo.DisplayName } catch {}
                if ([string]::IsNullOrEmpty($app)) {
                    try { $app = $n.AppInfo.Id } catch {}
                }
                $title = ""
                $body = ""
                try {
                    $binding = $n.Notification.Visual.GetBinding([Windows.UI.Notifications.KnownNotificationBindings]::ToastGeneric)
                    if ($binding) {
                        $texts = @($binding.GetTextElements())
                        if ($texts.Count -gt 0) {
                            $title = ([regex]::Replace($texts[0].Text, "[\u200B-\u200F\u202A-\u202E\u2066-\u2069\r\n]+", " ")).Trim()
                        }
                        if ($texts.Count -gt 1) {
                            $bodyList = @()
                            for ($i = 1; $i -lt $texts.Count; $i++) {
                                if ($texts[$i].Text) {
                                    $seg = ([regex]::Replace($texts[$i].Text, "[\u200B-\u200F\u202A-\u202E\u2066-\u2069\r\n]+", " ")).Trim()
                                    if ($seg) { $bodyList += $seg }
                                }
                            }
                            $body = ($bodyList -join ' ').Trim()
                        }
                    }
                } catch {}

                $appClean = if ($app) { ([regex]::Replace($app, "[\u200B-\u200F\u202A-\u202E\u2066-\u2069\r\n]+", " ")).Trim() } else { "System" }
                if ([string]::IsNullOrWhiteSpace($title) -and [string]::IsNullOrWhiteSpace($body)) { continue }
                if ($appClean -match '(?i)alienware|awcc|dell optimizer|supportassist|hp support|lenovo vantage|armoury crate') { continue }

                $key = "$($n.Id):$($title.GetHashCode()):$($body.GetHashCode())"
                if (-not $seen.ContainsKey($key)) {
                    $seen[$n.Id] = $true
                    $seen[$key] = $true
                    $isComm = ($appClean -match '(?i)whatsapp|telegram|discord|slack|teams|signal|messenger|messages|outlook|mail|thunderbird|phone link|skype')

                    if ($appClean -or $title -or $body) {
                        $obj = @{
                            type = "notification"
                            id = $n.Id
                            app = $appClean
                            title = $title
                            body = $body
                            category = if ($isComm) { "communication" } else { "system" }
                            time = $n.CreationTime.ToString("o")
                        }
                        $json = $obj | ConvertTo-Json -Compress
                        [Console]::Out.WriteLine($json)
                        [Console]::Out.Flush()
                    }
                }
            }
        }
        # Keep seen hash bounded to avoid memory growth
        if ($seen.Count -gt 400) {
            $keys = @($seen.Keys)
            for ($k = 0; $k -lt ($keys.Count - 200); $k++) {
                $seen.Remove($keys[$k])
            }
        }
    } catch {}
}
