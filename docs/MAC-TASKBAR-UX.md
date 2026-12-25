# MeNotch · macOS Tahoe Desktop

Select **macOS Tahoe Desktop** in the taskbar style picker. This layout uses your Windows wallpaper, running apps, media session and notification history. The mountain wallpaper, app selection and sample messages in the design reference remain personal choices.

## Desktop behavior

| Surface | How to use it | Layout rule |
| --- | --- | --- |
| Menu bar | Open MeNotch, File, Edit, View, Window or Help | One 32 DIP bar with 2 DIP above and below. Windows reserves 36 DIP when top reservation succeeds. |
| Center activity | Click artwork for details or use playback controls | A single activity area shows media, downloads, timers or a notification. Long titles truncate. |
| Tray | Open Search, Wi-Fi, Bluetooth or Control Center. Click the clock for the calendar. | The right edge belongs to the current monitor. Narrow screens use fewer shortcuts and a shorter clock. |
| Control Center | Use arrows for device lists, then Back for the main panel | Connectivity and media share a row. Brightness and volume span both columns. Eight shortcuts use four columns. |
| Notifications | Dismiss one message or use Clear all | Control Center and the calendar share the same list and handlers. The list scrolls so new messages cannot grow the panel indefinitely. |
| Dock | Select an app or hover for previews | Icons stay at the configured size. The capsule leaves a 12 DIP bottom gap. Dots indicate running apps. |

## Why the layout broke

The old tray showed a second media widget on playback. In the 1080 DIP test its left edge reached x=399 while the center controls occupied x=435–645. Mac mode now keeps playback in the center. The common Windows layout keeps its own widgets.

The Control Center grid expanded to 441 DIP inside a 346 DIP content area. A long media title pushed the final column out of view. Both columns now allow shrinking, and the text truncates within its own column. During startup the native popup can receive a new measured size while waiting for glass effects. The reveal step now keeps that size.

The Dock previously reached y=96 inside a 90 DIP window. Its container now uses the same height as its glass surface. With 42 DIP icons the surface spans y=12–78.

## Code map

- [Renderer](../src/renderer/taskbar.js) handles live state, popup requests and notification ownership.
- [Styles](../src/renderer/taskbar.css) define the responsive bar, fixed Dock and Control Center grid.
- [Window controller](../src/modules/taskbar-window-controller.js) places tray panels 8 DIP inside the current screen and constrains their height.
- [Manager](../src/modules/taskbar-manager.js) validates popup IDs, commits bounds and coordinates AppBar state.
- [Windows helper](../src/modules/media-session.ps1) handles native display state and thumbnail windows.

## Regression checks

The isolated Electron run checked 640, 720, 864, 1080, 1280 and 1670 DIP widths with a long song title and battery status. A transition to 864 DIP exposed a stale date label. The clock now updates on resize. All six sizes passed the menu, media and tray separation check after the change.

These captures use sample data and a plain backing surface. The red square is a test artwork fixture. Native glass depends on the Windows compositor.

![Menu bar at 1080 DIP](verification/mac-ui/portrait.png)

![Control Center and notifications](verification/mac-ui/center.png)

![Dock clearance](verification/mac-ui/dock.png)

From the project root run these checks in PowerShell with the bundled Electron runtime available.

```powershell
node scripts/test-taskbar-layout.js
node scripts/test-native-taskbar-visibility-contract.js
.\runtime\electron.exe scripts/test-mac-menu-electron.js
```

The first two checks simulate geometry and check implementation contracts. The Electron test opens hidden windows with sample data. It checks bar separation, bottom clearance, all eight tiles, moving the notification list back to the calendar, six menus, Wi-Fi and Bluetooth views, and preview groups of 1, 3, 8, 12 and 1 windows. Set MENOTCH_UI_REPORT to an existing directory to capture test surfaces.

## Physical Windows verification plan

1. Try standard and portrait displays, including a monitor to the left and one above. Mix 100%, 125% and 150% scaling. Confirm every panel opens on the screen that received the click.
2. Maximize Chrome and Explorer. Check tabs and caption buttons. Enter F11 on one screen and verify full coverage there. Exit and check that only that screen restores its reservation.
3. Play a song with a long title and large artwork. Move between the Dock and a preview repeatedly. Check the top bar, thumbnail content and hit targets at both ends of the Dock.
4. Check light and dark wallpapers, native Acrylic and fallback glass. Verify real Wi-Fi, Bluetooth, brightness and sound responses on supported hardware.
5. Reconnect a monitor, resume from sleep and quit normally. Confirm that the original Windows taskbar and work areas return. Record any native auto-hide edge, flicker or stale reservation by monitor.

These physical checks remain separate from the isolated renderer results.
