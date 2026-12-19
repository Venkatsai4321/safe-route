$ErrorActionPreference = "Continue"

# 1. Ensure Windows system tools and Android platform-tools are in PATH
$sdkDefault = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path = "C:\Windows\System32;C:\Windows\System32\WindowsPowerShell\v1.0;$sdkDefault\platform-tools;$env:Path"

# 2. Locate JDK (prefer Android Studio JBR or JDK 17/21 compatible with Gradle 8.2.1)
$jdkCandidates = @(
  $env:JAVA_HOME,
  "C:\Program Files\Android\Android Studio\jbr",
  "C:\Program Files\Android\Android Studio\jre",
  "$env:LOCALAPPDATA\Programs\Android Studio\jbr"
)
$extraJdks = Get-ChildItem `
  "C:\Program Files\Java\jdk-17*", `
  "C:\Program Files\Java\jdk-21*", `
  "C:\Program Files\Eclipse Adoptium\jdk-17*", `
  "C:\Program Files\Eclipse Adoptium\jdk-21*", `
  "C:\Program Files\Microsoft\jdk-17*", `
  "C:\Program Files\Microsoft\jdk-21*", `
  "C:\Program Files\Java\jdk*", `
  "C:\Program Files\Eclipse Adoptium\jdk*", `
  "C:\Program Files\Microsoft\jdk*" `
  -Directory -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }

$jdk = ($jdkCandidates + $extraJdks) |
  Where-Object { $_ -and (Test-Path "$_\bin\java.exe") } |
  Select-Object -First 1

if (-not $jdk) {
  Write-Host "ERROR: No Java JDK found on this PC." -ForegroundColor Red
  Write-Host "Install JDK 17 by running: winget install EclipseAdoptium.Temurin.17.JDK" -ForegroundColor Yellow
  exit 1
}

$env:JAVA_HOME = $jdk
$env:Path = "$jdk\bin;$env:Path"
Write-Host "Using JAVA_HOME: $jdk" -ForegroundColor Green

# 3. Locate Android SDK and write android\local.properties
$androidSdk = @($env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, $sdkDefault) |
  Where-Object { $_ -and (Test-Path $_) } |
  Select-Object -First 1

if (-not $androidSdk) {
  Write-Host "ERROR: Android SDK not found at $sdkDefault." -ForegroundColor Red
  exit 1
}

$env:ANDROID_HOME = $androidSdk
$escapedSdk = $androidSdk.Replace("\", "/")
Set-Content -Path (Join-Path $PSScriptRoot "android\local.properties") -Value "sdk.dir=$escapedSdk" -Encoding ASCII
Write-Host "Using ANDROID_HOME: $androidSdk" -ForegroundColor Green

# 4. Check connected USB device
Write-Host "Checking connected USB Android device..." -ForegroundColor Cyan
& adb devices
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 5. Build web bundle + sync Capacitor + copy google-services.json
Set-Location $PSScriptRoot
npm run android:sync
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 6. Build debug APK, install on USB device (or push to Downloads fallback), and launch
Set-Location (Join-Path $PSScriptRoot "android")
.\gradlew.bat assembleDebug
$gradleExit = $LASTEXITCODE
Set-Location $PSScriptRoot
if ($gradleExit -ne 0) { exit $gradleExit }

$apkPath = Join-Path $PSScriptRoot "android\app\build\outputs\apk\debug\app-debug.apk"
Write-Host "Installing APK onto USB Android device..." -ForegroundColor Cyan
& adb install -r -t $apkPath
if ($LASTEXITCODE -ne 0) {
  Write-Host "USB direct install was blocked on device (enable Developer Options -> Install via USB). Copying APK to /sdcard/Download/SafeRoute.apk..." -ForegroundColor Yellow
  & adb push $apkPath /sdcard/Download/SafeRoute.apk
  Write-Host "Open Files -> Downloads -> SafeRoute.apk on your phone to finish installing." -ForegroundColor Yellow
  exit 1
}

Write-Host "Launching SafeRoute (com.saferoute.app) on your Android device..." -ForegroundColor Green
& adb shell monkey -p com.saferoute.app -c android.intent.category.LAUNCHER 1
