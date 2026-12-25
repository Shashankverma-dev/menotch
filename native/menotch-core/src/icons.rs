use base64::Engine;
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use windows::core::{HSTRING, PCWSTR};
use windows::Win32::Foundation::{HWND, RECT};
use windows::Win32::Graphics::Gdi::{
    CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, GetDC, ReleaseDC, SelectObject,
    BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HBITMAP, HDC,
};
use windows::Win32::Graphics::Imaging::{
    CLSID_WICImagingFactory, GUID_ContainerFormatPng, GUID_WICPixelFormat32bppBGRA,
    IWICImagingFactory, WICBitmapEncoderNoCache,
};
use windows::Win32::Storage::Xps::{PrintWindow, PRINT_WINDOW_FLAGS};
use windows::Win32::System::Com::StructuredStorage::CreateStreamOnHGlobal;
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED};
use windows::Win32::System::Memory::{GlobalLock, GlobalSize, GlobalUnlock};
use windows::Win32::UI::Shell::{SHGetFileInfoW, SHFILEINFOW, SHGFI_ICON, SHGFI_LARGEICON};
use windows::Win32::UI::WindowsAndMessaging::{
    DestroyIcon, DrawIconEx, GetWindowRect, IsHungAppWindow, IsIconic, IsWindow, IsWindowVisible,
    DI_NORMAL,
};

fn icon_cache() -> &'static Mutex<HashMap<String, String>> {
    static CACHE: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

unsafe fn encode_bgra_to_png_data_url(width: u32, height: u32, bgra: &[u8]) -> Option<String> {
    if width == 0 || height == 0 || bgra.len() < (width * height * 4) as usize {
        return None;
    }
    let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
    let factory: IWICImagingFactory =
        CoCreateInstance(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER).ok()?;
    let stream = CreateStreamOnHGlobal(None, true).ok()?;
    let encoder = factory
        .CreateEncoder(&GUID_ContainerFormatPng, std::ptr::null())
        .ok()?;
    encoder
        .Initialize(&stream, WICBitmapEncoderNoCache)
        .ok()?;
    let mut frame = None;
    let mut props = None;
    encoder.CreateNewFrame(&mut frame, &mut props).ok()?;
    let frame = frame?;
    frame.Initialize(None).ok()?;
    frame.SetSize(width, height).ok()?;
    let mut fmt = GUID_WICPixelFormat32bppBGRA;
    frame.SetPixelFormat(&mut fmt).ok()?;
    let stride = width * 4;
    frame.WritePixels(height, stride, bgra).ok()?;
    frame.Commit().ok()?;
    encoder.Commit().ok()?;

    let hglobal = windows::Win32::System::Com::StructuredStorage::GetHGlobalFromStream(&stream).ok()?;
    let size = GlobalSize(hglobal);
    if size == 0 {
        return None;
    }
    let ptr = GlobalLock(hglobal) as *const u8;
    if ptr.is_null() {
        return None;
    }
    let slice = std::slice::from_raw_parts(ptr, size);
    let b64 = base64::engine::general_purpose::STANDARD.encode(slice);
    let _ = GlobalUnlock(hglobal);
    Some(format!("data:image/png;base64,{b64}"))
}

unsafe fn dib_to_png_data_url(hbm: HBITMAP, hdc: HDC, width: i32, height: i32) -> Option<String> {
    if hbm.0.is_null() || width <= 0 || height <= 0 {
        return None;
    }
    let mut bmi = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: width,
            biHeight: -height, // top-down
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        },
        ..Default::default()
    };
    let mut pixels = vec![0u8; (width * height * 4) as usize];
    let lines = windows::Win32::Graphics::Gdi::GetDIBits(
        hdc,
        hbm,
        0,
        height as u32,
        Some(pixels.as_mut_ptr() as *mut _),
        &mut bmi,
        DIB_RGB_COLORS,
    );
    if lines == 0 {
        return None;
    }
    encode_bgra_to_png_data_url(width as u32, height as u32, &pixels)
}

pub fn extract_shell_icon(target_path: &str, size_px: i32) -> serde_json::Value {
    let key = format!("{}|{}", target_path.to_lowercase(), size_px.clamp(16, 128));
    if let Some(cached) = icon_cache().lock().unwrap_or_else(|e| e.into_inner()).get(&key).cloned() {
        return serde_json::json!({ "ok": !cached.is_empty(), "iconData": cached, "cached": true });
    }
    let sz = size_px.clamp(16, 96);
    let data_url = unsafe {
        let mut sfi = SHFILEINFOW::default();
        let hpath = HSTRING::from(target_path);
        let rc = SHGetFileInfoW(
            PCWSTR(hpath.as_ptr()),
            windows::Win32::Storage::FileSystem::FILE_ATTRIBUTE_NORMAL,
            Some(&mut sfi),
            std::mem::size_of::<SHFILEINFOW>() as u32,
            SHGFI_ICON | SHGFI_LARGEICON,
        );
        if rc == 0 || sfi.hIcon.0.is_null() {
            String::new()
        } else {
            let screen_dc = GetDC(HWND::default());
            let mem_dc = CreateCompatibleDC(screen_dc);
            let bmi = BITMAPINFO {
                bmiHeader: BITMAPINFOHEADER {
                    biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: sz,
                    biHeight: -sz,
                    biPlanes: 1,
                    biBitCount: 32,
                    biCompression: BI_RGB.0,
                    ..Default::default()
                },
                ..Default::default()
            };
            let mut bits: *mut std::ffi::c_void = std::ptr::null_mut();
            let hbm = CreateDIBSection(mem_dc, &bmi, DIB_RGB_COLORS, &mut bits, None, 0).ok();
            let out = if let Some(hb) = hbm {
                let old = SelectObject(mem_dc, hb);
                if !bits.is_null() {
                    std::ptr::write_bytes(bits as *mut u8, 0, (sz * sz * 4) as usize);
                }
                let _ = DrawIconEx(mem_dc, 0, 0, sfi.hIcon, sz, sz, 0, None, DI_NORMAL);
                let res = if !bits.is_null() {
                    let slice = std::slice::from_raw_parts(bits as *const u8, (sz * sz * 4) as usize);
                    encode_bgra_to_png_data_url(sz as u32, sz as u32, slice)
                } else {
                    None
                };
                SelectObject(mem_dc, old);
                let _ = DeleteObject(hb);
                res.unwrap_or_default()
            } else {
                String::new()
            };
            let _ = DeleteDC(mem_dc);
            let _ = ReleaseDC(HWND::default(), screen_dc);
            let _ = DestroyIcon(sfi.hIcon);
            out
        }
    };

    if !data_url.is_empty() {
        let mut g = icon_cache().lock().unwrap_or_else(|e| e.into_inner());
        if g.len() > 256 {
            g.clear();
        }
        g.insert(key, data_url.clone());
    }
    serde_json::json!({ "ok": !data_url.is_empty(), "iconData": data_url, "via": "wic" })
}

pub fn capture_window_thumbnail(hwnd_val: isize) -> serde_json::Value {
    use windows::Win32::Graphics::Gdi::{SetStretchBltMode, StretchBlt, HALFTONE, SRCCOPY};
    let hwnd = HWND(hwnd_val as *mut _);
    unsafe {
        if hwnd.0.is_null()
            || !IsWindow(hwnd).as_bool()
            || !IsWindowVisible(hwnd).as_bool()
            || IsIconic(hwnd).as_bool()
            || IsHungAppWindow(hwnd).as_bool()
        {
            return serde_json::json!({ "ok": false, "dataUrl": "" });
        }
        let mut rc = RECT::default();
        if GetWindowRect(hwnd, &mut rc).is_err() {
            return serde_json::json!({ "ok": false, "dataUrl": "" });
        }
        let w = rc.right - rc.left;
        let h = rc.bottom - rc.top;
        if w < 16 || h < 16 || w > 8192 || h > 8192 {
            return serde_json::json!({ "ok": false, "dataUrl": "" });
        }
        let screen_dc = GetDC(HWND::default());
        let src_dc = CreateCompatibleDC(screen_dc);
        let src_bmi = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: w,
                biHeight: -h,
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let mut src_bits: *mut std::ffi::c_void = std::ptr::null_mut();
        let src_bm = match CreateDIBSection(src_dc, &src_bmi, DIB_RGB_COLORS, &mut src_bits, None, 0) {
            Ok(hb) => hb,
            Err(_) => {
                let _ = DeleteDC(src_dc);
                let _ = ReleaseDC(HWND::default(), screen_dc);
                return serde_json::json!({ "ok": false, "dataUrl": "" });
            }
        };
        let old_src = SelectObject(src_dc, src_bm);
        // PW_RENDERFULLCONTENT = 0x2 captures modern DWM/Electron/UWP surfaces accurately.
        let ok = PrintWindow(hwnd, src_dc, PRINT_WINDOW_FLAGS(2)).as_bool();
        let url = if ok {
            // Downscale to compact thumbnail (max 360px wide / 240px high) so IPC stays tiny & fast.
            let max_w = 360.0f64;
            let max_h = 240.0f64;
            let scale = (max_w / w as f64).min(max_h / h as f64).min(1.0);
            let tw = ((w as f64) * scale).round().max(16.0) as i32;
            let th = ((h as f64) * scale).round().max(16.0) as i32;
            if tw < w || th < h {
                let dst_dc = CreateCompatibleDC(screen_dc);
                let dst_bmi = BITMAPINFO {
                    bmiHeader: BITMAPINFOHEADER {
                        biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                        biWidth: tw,
                        biHeight: -th,
                        biPlanes: 1,
                        biBitCount: 32,
                        biCompression: BI_RGB.0,
                        ..Default::default()
                    },
                    ..Default::default()
                };
                let mut dst_bits: *mut std::ffi::c_void = std::ptr::null_mut();
                let res = match CreateDIBSection(dst_dc, &dst_bmi, DIB_RGB_COLORS, &mut dst_bits, None, 0) {
                    Ok(dst_bm) => {
                        let old_dst = SelectObject(dst_dc, dst_bm);
                        let _ = SetStretchBltMode(dst_dc, HALFTONE);
                        let _ = StretchBlt(dst_dc, 0, 0, tw, th, src_dc, 0, 0, w, h, SRCCOPY);
                        let encoded = dib_to_png_data_url(dst_bm, dst_dc, tw, th).unwrap_or_default();
                        SelectObject(dst_dc, old_dst);
                        let _ = DeleteObject(dst_bm);
                        encoded
                    }
                    Err(_) => String::new(),
                };
                let _ = DeleteDC(dst_dc);
                res
            } else {
                dib_to_png_data_url(src_bm, src_dc, w, h).unwrap_or_default()
            }
        } else {
            String::new()
        };
        SelectObject(src_dc, old_src);
        let _ = DeleteObject(src_bm);
        let _ = DeleteDC(src_dc);
        let _ = ReleaseDC(HWND::default(), screen_dc);
        serde_json::json!({ "ok": !url.is_empty(), "dataUrl": url, "via": "wic" })
    }
}
