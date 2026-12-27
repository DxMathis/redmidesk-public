$ErrorActionPreference='Stop'
$root=$PSScriptRoot
$source=Join-Path $root 'tools\vdd-driver\VirtualDisplayDriver'
$devcon=Join-Path $root 'tools\vdd-control\Dependencies\devcon.exe'
$target='C:\VirtualDisplayDriver'
if((Get-AuthenticodeSignature -LiteralPath (Join-Path $source 'mttvdd.cat')).Status -ne 'Valid'){throw 'Treiberkatalog-Signatur ungültig.'}
if((Get-AuthenticodeSignature -LiteralPath $devcon).Status -ne 'Valid'){throw 'Installationswerkzeug-Signatur ungültig.'}
Start-Transcript -Path (Join-Path $root 'state\vdd-install.log') -Append
try {
 if(Test-Path -LiteralPath $target){throw 'C:\VirtualDisplayDriver existiert bereits. Vorhandene Konfiguration wird nicht überschrieben.'}
 New-Item -ItemType Directory -Path $target | Out-Null
 Copy-Item -Path (Join-Path $source '*') -Destination $target -Recurse
 [xml]$settings=Get-Content -Raw -LiteralPath (Join-Path $target 'vdd_settings.xml')
 $settings.vdd_settings.monitors.count='1'
 $settings.vdd_settings.global.InnerXml='<g_refresh_rate>60</g_refresh_rate>'
 $settings.vdd_settings.resolutions.InnerXml='<resolution><width>1280</width><height>720</height><refresh_rate>60</refresh_rate></resolution><resolution><width>1920</width><height>1080</height><refresh_rate>60</refresh_rate></resolution>'
 $settings.Save((Join-Path $target 'vdd_settings.xml'))
 & $devcon install (Join-Path $target 'MttVDD.inf') 'Root\MttVDD'
 $installExit=$LASTEXITCODE
 Write-Output "DEVCON_EXIT=$installExit"
 if($installExit -gt 1){throw "Treiberinstallation fehlgeschlagen: $installExit"}
 # Other display drivers are left untouched.

 Get-PnpDevice -Class Display -PresentOnly | Where-Object FriendlyName -Match 'Mike|Virtual|MTT' | Format-List Status,FriendlyName,InstanceId
} finally {Stop-Transcript}


