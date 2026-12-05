# MeNotch Master Recovery — Testing & Verification Report

Verification was executed against freshly built `U:\notch\dist\win-unpacked\MeNotch.exe` using Chrome DevTools Protocol (`127.0.0.1:9239`), native Win32/DWM IPC diagnostics, PNG RGBA pixel auditing, and static compiler/AST gates.

## 1. Static Build & Compiler Gates
| Check | Target Scope | Result |
| :--- | :--- | :--- |
| JS Syntax (`node --check`) | `main.js`, `preload.js`, `taskbar-manager.js`, `renderer.js`, `taskbar.js`, `taskbar-preload.js` | **PASS (`0` errors)** |
| PowerShell AST Parser | `src/modules/media-session.ps1` | **PASS (`0` errors)** |
| C# 5 Strict Compile (`CSharpCodeProvider`) | Inline `[TwoCode.Front]` Win32/DWM assembly inside `media-session.ps1` | **PASS (`CSHARP_STRICT_COMPILE_OK`)** |
| CSS Brace Balance | `styles.css` (`2021` pairs), `taskbar.css` (`593` pairs), `glass-host.css` (`29` pairs) | **PASS (`0` mismatched braces)** |
| Standalone Bundle & Stamp | `npm run build:glass` + `node scripts/package-app.js` | **PASS (`exit 0`, icon stamped)** |

## 2. Automated E2E & Functional Verification (`task-10578`)

### Notch Bounds & Black Box Elimination
- **Collapsed**: `winBounds: 400x48`, `.notchContainer: 260x26`, `lastNotchGlassSig: "4394254|400x48|70,0,260,26,13,true,44201A18"`.
- **Expanded Home**: `winBounds: 432x222`, `.notchContainer: 420x210`, `lastNotchGlassSig: "4394254|432x222|6,0,420,210,24,false,44201A18"`.
- **PNG Alpha Audit (`decodePngRgbaStats`)**:
  - Collapsed PNG (`400x48`): `1915` sampled outside pixels -> `outsideOpaque: 0`, `outsideDarkOpaque: 0`.
  - Expanded Home PNG (`432x222`): `87` sampled margin pixels -> `outsideOpaque: 0`, `outsideDarkOpaque: 0`.
- **Music Idle Timestamps**: Verified `#npMusicTimeElapsed = "0:00"`, `#npMusicTimeRemaining = "--:--"`.

### Taskbar Quick Preview Anchor Positioning (With Mid-Hover `renderAppStrip(true)` DOM Replacement)
| Button Role | Button Label | Anchor Center X | Preview Rect (`left`, `width`) | Preview Center X | Delta | DWM Live Slots |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Leftmost | File Explorer (`pin:explorer`) | `573` | `left: 239`, `w: 662` | `570` | `3 px` | `0` (all Explorer windows minimized) |
| Center | Antigravity IDE (`grp:...`) | `783` | `left: 651`, `w: 264` | `783` | **`0 px`** | `1` (`has-dwm-live`) |
| Rightmost | Claude (`grp:...claude`) | `867` | `left: 735`, `w: 264` | `867` | **`0 px`** | `1` (`has-dwm-live`) |

### Thumbnail Capture Integrity & DWM Slots (`window.taskbar.getWindows()`)
- **Valid Live Bitmap Captures**:
  - `Antigravity IDE` (`hwnd: 462254`, `isMin: false`): `220x150` (`minL: 21, maxL: 152, meanL: 41`, `isUniformBlank: false`).
  - `Google Chrome` (`hwnd: 67030`, `isMin: false`): `220x119` (`minL: 35, maxL: 255, meanL: 226`, `isUniformBlank: false`).
- **Blank-White Rejection Verified**:
  - `Claude` (`hwnd: 1838852`, `isMin: false`): `getWindowThumb` returned empty string (`gotDataUrl: false`), confirming uniform white Chromium capture rejection (`IsUniformOrBlankBitmap` / BGRA grid guard).
- **Minimized Fallback**:
  - `Microsoft Store`, minimized Chrome tab, and `3` Explorer windows (`isMin: true`): cleanly returned `gotDataUrl: false` without synthetic white cards.
- **Native `syncDwmPreviews`**:
  - `462254` (Antigravity): `available: true` (`1080x1872`, `ok`)
  - `67030` (Chrome): `available: true` (`1920x1032`, `ok`)
  - `1838852` (Claude): `available: true` (`1080x1872`, `ok`)
  - `5375518` (Microsoft Store): `available: false` (`"minimized"`)

### Teardown & CLI Recovery
- `--restore-taskbar`: `restoreExitZero: true`.
- Post-verification host check: `ACTIVE_MENOTCH=0` (note: right at `finally` timing before final OS handle reap, `remainingProcs` temporarily reported `4` -> `1` exited handle -> settled at `0`).

## 3. Environment-Constrained Checks (`NOT TESTED`)
Due to Windows UIPI and background shell desktop isolation in the automation environment, the following physical OS checks could not be executed programmatically and remain **NOT TESTED**:
- Live physical `SetCursorPos` pointer sweeps across real Win32 desktop windows.
- OS-level GDI `CopyFromScreen` composited desktop capture of DWM-rendered glass + `MeNotchDwmSlotCls` video frames on the active physical user monitor.
- Explorer `Shell_TrayWnd` hide/restore visual toggle verification (session `FindWindow('Shell_TrayWnd')` returns `0` under isolated shell context).
