//! Native Windows text for the light download list's opaque cells.
use egui::{Color32, FontId, Painter, TextureHandle, pos2, vec2};
use std::{collections::HashMap, ptr::null_mut};
use windows_sys::Win32::{Foundation::SIZE, Graphics::Gdi::*};

type CacheKey = (i32, Color32, Color32, String);

#[derive(Clone, Default)]
struct Cache(HashMap<CacheKey, TextureHandle>);

pub(crate) fn paint(
    painter: &Painter,
    font: &FontId,
    x: f32,
    baseline: f32,
    text: &str,
    (ink, background): (Color32, Color32),
) -> bool {
    if text.is_empty() {
        return true;
    }
    let theme = crate::theme::current();
    if theme.id != "classic"
        || crate::winui::rtl()
        || crate::theme::chosen_ui_font().is_some()
        || !text
            .chars()
            .all(|c| c.is_ascii_graphic() || c == ' ' || c == '…')
    {
        return false;
    }
    let scale = painter.ctx().pixels_per_point();
    let em = (font.size * scale).round() as i32;
    let key = (em, ink, background, text.to_owned());
    let cache_id = egui::Id::unique("native-list-text");
    let texture = painter.ctx().data_mut(|data| {
        let cache = data.get_temp_mut_or_default::<Cache>(cache_id);
        cache.0.get(&key).cloned()
    });
    let texture = match texture {
        Some(texture) => texture,
        None => {
            let Some(image) = rasterize(em, text, ink, background) else {
                return false;
            };
            let tex = painter.ctx().load_texture(
                "native list text",
                image,
                egui::TextureOptions::NEAREST,
            );
            painter.ctx().data_mut(|data| {
                let cache = data.get_temp_mut_or_default::<Cache>(cache_id);
                if cache.0.len() >= 512 {
                    cache.0.clear();
                }
                cache.0.insert(key, tex.clone());
            });
            tex
        }
    };
    let [width, height] = texture.size();
    let pixel = |point: f32| (point * scale).round() / scale;
    let origin = pos2(pixel(x), pixel(baseline) - (em + 1) as f32 / scale);
    painter.image(
        texture.id(),
        egui::Rect::from_min_size(origin, vec2(width as f32 / scale, height as f32 / scale)),
        egui::Rect::from_min_max(pos2(0.0, 0.0), pos2(1.0, 1.0)),
        Color32::WHITE,
    );
    true
}

fn rasterize(em: i32, text: &str, ink: Color32, background: Color32) -> Option<egui::ColorImage> {
    let utf16: Vec<u16> = text.encode_utf16().collect();
    let count = i32::try_from(utf16.len()).ok()?;
    let colorref = |c: Color32| u32::from_le_bytes([c.r(), c.g(), c.b(), 0]);
    // The DC and its selected objects are private to this call. Delete the DC before
    // releasing its font and bitmap, and copy the DIB pixels while the bitmap is alive.
    unsafe {
        let dc = CreateCompatibleDC(null_mut());
        if dc.is_null() {
            return None;
        }
        let font = CreateFontW(
            -em,
            0,
            0,
            0,
            400,
            0,
            0,
            0,
            DEFAULT_CHARSET.into(),
            0,
            0,
            CLEARTYPE_QUALITY.into(),
            0,
            windows_sys::core::w!("Tahoma"),
        );
        let mut bitmap = null_mut();
        let result = (|| {
            if font.is_null() || SelectObject(dc, font).is_null() {
                return None;
            }
            let mut extent = SIZE { cx: 0, cy: 0 };
            if GetTextExtentPoint32W(dc, utf16.as_ptr(), count, &mut extent) == 0 {
                return None;
            }
            let width = extent.cx.checked_add(2)?;
            let height = em.checked_add(4)?;
            if !(1..=4096).contains(&width) || !(1..=128).contains(&height) {
                return None;
            }
            let mut info = BITMAPINFO::default();
            let header = &mut info.bmiHeader;
            header.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
            header.biWidth = width;
            header.biHeight = -height;
            header.biPlanes = 1;
            header.biBitCount = 32;
            header.biCompression = BI_RGB;
            let mut bits = null_mut();
            bitmap = CreateDIBSection(dc, &info, DIB_RGB_COLORS, &mut bits, null_mut(), 0);
            if bitmap.is_null() || bits.is_null() || SelectObject(dc, bitmap).is_null() {
                return None;
            }
            std::slice::from_raw_parts_mut(bits.cast::<[u8; 4]>(), (width * height) as usize)
                .fill([background.b(), background.g(), background.r(), 0]);
            SetTextColor(dc, colorref(ink));
            SetBkMode(dc, TRANSPARENT as i32);
            SetTextAlign(dc, TA_BASELINE);
            if TextOutW(dc, 0, em + 1, utf16.as_ptr(), count) == 0 || GdiFlush() == 0 {
                return None;
            }
            let pixels =
                std::slice::from_raw_parts(bits.cast::<[u8; 4]>(), (width * height) as usize);
            let colors = pixels
                .iter()
                .map(|&[b, g, r, _]| Color32::from_rgb(r, g, b))
                .collect();
            Some(egui::ColorImage::new(
                [width as usize, height as usize],
                colors,
            ))
        })();
        DeleteDC(dc);
        if !bitmap.is_null() {
            DeleteObject(bitmap);
        }
        if !font.is_null() {
            DeleteObject(font);
        }
        result
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tahoma_renders_text_and_preserves_the_cell_background() {
        let image = rasterize(11, "File Name", Color32::BLACK, Color32::WHITE).unwrap();
        assert!(image.pixels.contains(&Color32::WHITE));
        assert!(image.pixels.iter().any(|pixel| pixel.r() < 128));
        assert!(image.pixels.iter().all(|pixel| pixel.a() == 255));
        let subpixels = image
            .pixels
            .iter()
            .filter(|pixel| pixel.r() != pixel.g() || pixel.g() != pixel.b())
            .count();
        eprintln!("Native GDI pixels with unequal RGB channels: {subpixels}");
    }
}
