# Visual Comparison Report (vs Reference `media_1797350157325_efcea20b.jpg`)

All rendered screenshots are stored under `docs/verification/screenshots/` (`desktopCapturer` composited captures + Chromium DOM captures).

| Screenshot | Verified Layout & Material Observations | Alignment with Reference (`1671×941`) |
| --- | --- | --- |
| `01-desktop-full.png` (`1920×1080`) | Full clean desktop: zero left desktop widgets (`widgetManager.windows.size === 0`), seamless full-width translucent top menu bar, centered WebGL2 rounded Dock pill at bottom. | Matches clean desktop composition & hierarchy |
| `02-upper-bar-idle.png` (`1920×64`) | Continuous hardware SWCA Acrylic blur blending warm sunset clouds behind menu bar; `#tbMacActivityBay` completely invisible (`rgba(0,0,0,0)`, `0px` border); crisp white menu actions & right tray (`6px` battery-clock spacing). | Matches seamless continuous menu bar |
| `03-upper-bar-media.png` (`1920×60`) | Compact center track metadata (`After Hours` / `The Weeknd`), waveform glyph, and `Prev` / `Pause` / `Next` controls without pill border clutter. | Matches active center media zone |
| `04-upper-bar-download.png` (`1920×60`) | Active download mode rendered inline in center bar with progress track. | Clean extension preserving seamless bar geometry |
| `05-notch-expanded-hover.png` (`404×310`) | Expanded `#tbMacActivityFlyout` synchronized with bar (`After Hours / The Weeknd`), bright readable white text over blurred Acrylic (`z-index: 2` stacking fix), seek bar, `Notifications` & `MeNotch Settings` frosted buttons. | Functional interactive notch matching glass spec |
| `06-dock-liquid-glass-composited.png` & `06b-dock-dom.png` | `551×73` WebGL2 capsule (`LiquidGlassWebGLRenderer`) with cropped alpine wallpaper refraction, Fresnel top rim, real app icons, group badge (`3`), running dots, divider, Recycle Bin (`11`). | Matches pill radius, icon spacing, and glass refraction |
| `07-quick-preview-single.png` (`304×234`) & `08-quick-preview-multi.png` (`684×214`) | Crisp single VS Code preview & 3-card Chrome multi-window row; fixed container bounds with zero clipping or vertical growth. | Matches floating card preview proportions |
| `09-control-center-composited.png` (`408×562`) | 5-row Control Center over real DWM Acrylic blur + hardware rounded corners (`DWMWCP_ROUND`), `Wi-Fi` & `Bluetooth` split tiles + `After Hours` card, Brightness/Volume sliders, 4×2 8 utility tiles, clean unclipped `100% · Charging` & `All Settings` footer. | Matches 5-row Control Center architecture |
| `10-wifi-subpanel.png` & `11-bluetooth-subpanel.png` (`404×247`) | Compact navigation (`resizePopup` dynamically shrinks both Wi-Fi and Bluetooth subpanels to ~`247px` without blank vertical hangover). | Matches compact subpanel geometry |
| `12-notification-center-composited.png` (`372×239`) | Notification Center over DWM Acrylic blur (`Notifications`, `Clear all`, app cards; test items synthetic). | Matches clean card layout |
| `13-control-center-light-tone.png` (`404×558`) | Light tone switches SWCA tint (`8AF2F6FC`) & `--lg-text-primary` to luminous pearl glass with crisp dark-slate typography across cards, sliders, tiles, and footer. | Verified adaptive dark/light contrast |
| `14-portrait-bar.png` (`1080×44`) & `15-secondary-negative-bar.png` (`1920×55`) & `16-non-mac-dock-regression.png` | Crisp rendering on Portrait (`1080×1920`), Mixed-DPI negative (`-1536,216 @ 1.25x`), and standard `dock` non-Mac preset. | Full multi-monitor & preset parity |
