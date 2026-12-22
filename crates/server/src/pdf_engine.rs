use std::fmt::Write as _;

const PAGE_W: f32 = 595.28;
const PAGE_H: f32 = 841.89;
const MARGIN_X: f32 = 36.0;
const CONTENT_W: f32 = PAGE_W - 2.0 * MARGIN_X;
const HEADER_H: f32 = 74.0;
const FOOTER_H: f32 = 34.0;
const TOP_START_Y: f32 = PAGE_H - HEADER_H - 18.0;
const BOTTOM_LIMIT_Y: f32 = FOOTER_H + 16.0;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TextAlign {
    Left,
    Right,
    Center,
}

#[derive(Debug, Clone, Copy)]
pub struct TableColumn<'a> {
    pub title: &'a str,
    pub width: f32,
    pub align: TextAlign,
}

#[derive(Debug, Clone)]
pub struct PdfHeaderData<'a> {
    pub nombre_comercial: &'a str,
    pub subtitulo_negocio: &'a str,
    pub titulo_documento: &'a str,
    pub etiqueta_secundaria: &'a str,
    pub footer_texto: &'a str,
}

pub struct PdfBuilder {
    header: PdfHeaderDataOwned,
    pages: Vec<Vec<u8>>,
    cursor_y: f32,
}

struct PdfHeaderDataOwned {
    nombre_comercial: String,
    subtitulo_negocio: String,
    titulo_documento: String,
    etiqueta_secundaria: String,
    footer_texto: String,
}

impl PdfBuilder {
    #[must_use]
    pub fn new(header: PdfHeaderData<'_>) -> Self {
        let mut builder = Self {
            header: PdfHeaderDataOwned {
                nombre_comercial: header.nombre_comercial.to_owned(),
                subtitulo_negocio: header.subtitulo_negocio.to_owned(),
                titulo_documento: header.titulo_documento.to_owned(),
                etiqueta_secundaria: header.etiqueta_secundaria.to_owned(),
                footer_texto: header.footer_texto.to_owned(),
            },
            pages: Vec::new(),
            cursor_y: TOP_START_Y,
        };
        builder.new_page();
        builder
    }

    pub fn new_page(&mut self) {
        self.pages.push(Vec::new());
        self.cursor_y = TOP_START_Y;
        self.draw_header();
    }

    fn ensure_space(&mut self, needed_h: f32) {
        if self.cursor_y - needed_h < BOTTOM_LIMIT_Y {
            self.new_page();
        }
    }

    fn page_buf(&mut self) -> &mut Vec<u8> {
        if self.pages.is_empty() {
            self.pages.push(Vec::new());
        }
        // `pages` nunca está vacío por el chequeo anterior.
        let idx = self.pages.len() - 1;
        &mut self.pages[idx]
    }

    fn draw_header(&mut self) {
        let header_y = PAGE_H - HEADER_H;
        let nombre = self.header.nombre_comercial.clone();
        let sub = self.header.subtitulo_negocio.clone();
        let titulo = self.header.titulo_documento.clone();
        let etiqueta = self.header.etiqueta_secundaria.clone();

        let buf = self.page_buf();
        // Banda roja de marca #c5171a
        push_str(buf, "0.7725 0.0902 0.1020 rg\n");
        write_rect(buf, 0.0, header_y, PAGE_W, HEADER_H, true);

        // Isologo vectorial blanco (misma geometría que isologo.svg)
        draw_isologo_white(buf, MARGIN_X, header_y + 15.0, 0.46);

        // Nombre comercial en blanco
        push_str(buf, "1 1 1 rg\n");
        let nombre_lines = wrap_text(&nombre, 260.0, 16.0);
        let mut ny = header_y + HEADER_H - 28.0;
        for line in nombre_lines.iter().take(2) {
            draw_text(buf, "F2", 15.0, MARGIN_X + 68.0, ny, line);
            ny -= 16.0;
        }
        draw_text_wrapped_clipped(
            buf,
            "F1",
            8.0,
            MARGIN_X + 68.0,
            header_y + 16.0,
            260.0,
            &sub,
        );

        // Recuadro blanco a la derecha para el tipo de comprobante
        let box_w = 186.0;
        let box_h = 46.0;
        let box_x = PAGE_W - MARGIN_X - box_w;
        let box_y = header_y + 14.0;
        push_str(buf, "1 1 1 rg\n");
        write_rect(buf, box_x, box_y, box_w, box_h, true);

        push_str(buf, "0.7725 0.0902 0.1020 rg\n");
        draw_text_aligned(
            buf,
            "F2",
            12.0,
            box_x + 6.0,
            box_y + box_h - 20.0,
            box_w - 12.0,
            TextAlign::Center,
            &titulo,
        );
        push_str(buf, "0.4196 0.4471 0.5020 rg\n");
        draw_text_aligned(
            buf,
            "F1",
            7.2,
            box_x + 6.0,
            box_y + 10.0,
            box_w - 12.0,
            TextAlign::Center,
            &etiqueta,
        );
    }

    pub fn draw_spacer(&mut self, height: f32) {
        self.cursor_y -= height;
    }

    pub fn draw_info_pair_boxes(&mut self, left: (&str, &[String]), right: (&str, &[String])) {
        let gap = 12.0;
        let col_w = (CONTENT_W - gap) / 2.0;
        let inner_w = col_w - 16.0;
        let line_h = 11.5;

        let left_lines = wrap_lines(left.1, inner_w, 8.5);
        let right_lines = wrap_lines(right.1, inner_w, 8.5);
        let max_lines = left_lines.len().max(right_lines.len()).max(1);
        let box_h = 20.0 + (max_lines as f32) * line_h + 8.0;

        self.ensure_space(box_h + 6.0);
        let top_y = self.cursor_y;
        let bottom_y = top_y - box_h;

        let buf = self.page_buf();
        for (idx, (title, lines)) in [(left.0, &left_lines), (right.0, &right_lines)]
            .iter()
            .enumerate()
        {
            let bx = MARGIN_X + (idx as f32) * (col_w + gap);
            push_str(buf, "0.9765 0.9804 0.9843 rg\n");
            write_rect(buf, bx, bottom_y, col_w, box_h, true);
            push_str(buf, "0.8980 0.9059 0.9216 RG 0.6 w\n");
            write_rect(buf, bx, bottom_y, col_w, box_h, false);

            // Banda superior fina
            push_str(
                buf,
                if idx == 0 {
                    "0.7725 0.0902 0.1020 rg\n"
                } else {
                    "0.1216 0.1608 0.2157 rg\n"
                },
            );
            write_rect(buf, bx, top_y - 16.0, col_w, 16.0, true);
            push_str(buf, "1 1 1 rg\n");
            draw_text(buf, "F2", 7.8, bx + 8.0, top_y - 11.0, title);

            push_str(buf, "0.1216 0.1608 0.2157 rg\n");
            let mut ly = top_y - 28.0;
            for line in *lines {
                draw_text(buf, "F1", 8.5, bx + 8.0, ly, line);
                ly -= line_h;
            }
        }

        self.cursor_y = bottom_y - 10.0;
    }

    pub fn draw_balance_strip(&mut self, left: (&str, &str, bool), right: (&str, &str, bool)) {
        let gap = 12.0;
        let col_w = (CONTENT_W - gap) / 2.0;
        let box_h = 44.0;
        self.ensure_space(box_h + 6.0);
        let top_y = self.cursor_y;
        let bottom_y = top_y - box_h;

        let buf = self.page_buf();
        for (idx, (label, amount, alert)) in [left, right].iter().enumerate() {
            let bx = MARGIN_X + (idx as f32) * (col_w + gap);
            push_str(
                buf,
                if *alert {
                    "0.9961 0.9490 0.9490 rg\n"
                } else {
                    "0.9765 0.9804 0.9843 rg\n"
                },
            );
            write_rect(buf, bx, bottom_y, col_w, box_h, true);
            push_str(buf, "0.8980 0.9059 0.9216 RG 0.6 w\n");
            write_rect(buf, bx, bottom_y, col_w, box_h, false);

            push_str(buf, "0.4196 0.4471 0.5020 rg\n");
            draw_text(buf, "F1", 7.8, bx + 10.0, top_y - 14.0, label);
            push_str(
                buf,
                if *alert {
                    "0.8627 0.1490 0.1490 rg\n"
                } else {
                    "0.1216 0.1608 0.2157 rg\n"
                },
            );
            draw_text(buf, "F2", 12.5, bx + 10.0, bottom_y + 11.0, amount);
        }

        self.cursor_y = bottom_y - 12.0;
    }

    pub fn draw_section_title(&mut self, title: &str) {
        self.ensure_space(26.0);
        let y = self.cursor_y - 12.0;
        let buf = self.page_buf();
        push_str(buf, "0.1216 0.1608 0.2157 rg\n");
        draw_text(buf, "F2", 10.0, MARGIN_X, y, title);
        push_str(buf, "0.8980 0.9059 0.9216 RG 0.7 w\n");
        write_line(buf, MARGIN_X, y - 4.0, MARGIN_X + CONTENT_W, y - 4.0);
        self.cursor_y = y - 10.0;
    }

    pub fn draw_paragraph(&mut self, text: &str, font_size: f32) {
        let lines = wrap_text(text, CONTENT_W, font_size);
        let line_h = font_size + 3.5;
        for line in lines {
            self.ensure_space(line_h + 2.0);
            let y = self.cursor_y - font_size;
            let buf = self.page_buf();
            push_str(buf, "0.4196 0.4471 0.5020 rg\n");
            draw_text(buf, "F1", font_size, MARGIN_X, y, &line);
            self.cursor_y -= line_h;
        }
        self.cursor_y -= 4.0;
    }

    pub fn draw_table(&mut self, cols: &[TableColumn<'_>], rows: &[Vec<String>], font_size: f32) {
        let pad_x = 5.0;
        let pad_y = 4.0;
        let line_h = font_size + 2.8;
        let header_h = 20.0;

        self.ensure_space(header_h + line_h + pad_y * 2.0);
        self.draw_table_header(cols, header_h, pad_x);

        for (row_idx, row) in rows.iter().enumerate() {
            let mut wrapped_cells: Vec<Vec<String>> = Vec::with_capacity(cols.len());
            let mut max_lines = 1usize;

            for (col_idx, col) in cols.iter().enumerate() {
                let text = row.get(col_idx).map_or("", String::as_str);
                let avail = (col.width - 2.0 * pad_x).max(10.0);
                let lines = wrap_text(text, avail, font_size);
                max_lines = max_lines.max(lines.len().max(1));
                wrapped_cells.push(lines);
            }

            let row_h = (max_lines as f32) * line_h + pad_y * 2.0;
            if self.cursor_y - row_h < BOTTOM_LIMIT_Y {
                self.new_page();
                self.draw_table_header(cols, header_h, pad_x);
            }

            let top_y = self.cursor_y;
            let bottom_y = top_y - row_h;
            let buf = self.page_buf();

            if row_idx % 2 == 1 {
                push_str(buf, "0.9765 0.9804 0.9843 rg\n");
                write_rect(buf, MARGIN_X, bottom_y, CONTENT_W, row_h, true);
            }
            push_str(buf, "0.8980 0.9059 0.9216 RG 0.45 w\n");
            write_line(buf, MARGIN_X, bottom_y, MARGIN_X + CONTENT_W, bottom_y);

            push_str(buf, "0.1216 0.1608 0.2157 rg\n");
            let mut x = MARGIN_X;
            for (col_idx, col) in cols.iter().enumerate() {
                let lines = &wrapped_cells[col_idx];
                let mut ly = top_y - pad_y - font_size + 1.0;
                for line in lines {
                    draw_text_aligned(
                        buf,
                        "F1",
                        font_size,
                        x + pad_x,
                        ly,
                        (col.width - 2.0 * pad_x).max(6.0),
                        col.align,
                        line,
                    );
                    ly -= line_h;
                }
                x += col.width;
            }

            self.cursor_y = bottom_y;
        }
        self.cursor_y -= 10.0;
    }

    fn draw_table_header(&mut self, cols: &[TableColumn<'_>], header_h: f32, pad_x: f32) {
        let top_y = self.cursor_y;
        let bottom_y = top_y - header_h;
        let buf = self.page_buf();

        push_str(buf, "0.1216 0.1608 0.2157 rg\n");
        write_rect(buf, MARGIN_X, bottom_y, CONTENT_W, header_h, true);

        push_str(buf, "1 1 1 rg\n");
        let mut x = MARGIN_X;
        for col in cols {
            draw_text_aligned(
                buf,
                "F2",
                7.6,
                x + pad_x,
                bottom_y + 6.5,
                (col.width - 2.0 * pad_x).max(6.0),
                col.align,
                col.title,
            );
            x += col.width;
        }
        self.cursor_y = bottom_y;
    }

    pub fn draw_signatures(&mut self, labels: [&str; 3]) {
        let block_h = 68.0;
        self.ensure_space(block_h);
        // Si queda espacio holgado, ubicamos las firmas cerca del pie de la última página.
        if self.cursor_y > BOTTOM_LIMIT_Y + 95.0 {
            self.cursor_y = BOTTOM_LIMIT_Y + 62.0;
        }

        let gap = 22.0;
        let seg_w = (CONTENT_W - gap * 2.0) / 3.0;
        let line_y = self.cursor_y - 26.0;
        let buf = self.page_buf();

        for (idx, label) in labels.iter().enumerate() {
            let sx = MARGIN_X + (idx as f32) * (seg_w + gap);
            push_str(buf, "0.1216 0.1608 0.2157 RG 0.8 w\n");
            write_line(buf, sx, line_y, sx + seg_w, line_y);
            push_str(buf, "0.4196 0.4471 0.5020 rg\n");
            draw_text_aligned(
                buf,
                "F1",
                8.0,
                sx,
                line_y - 12.0,
                seg_w,
                TextAlign::Center,
                label,
            );
        }

        self.cursor_y = line_y - 20.0;
    }

    #[must_use]
    pub fn finish(mut self) -> Vec<u8> {
        let total_pages = self.pages.len().max(1);
        let footer_text = self.header.footer_texto.clone();

        for (idx, page) in self.pages.iter_mut().enumerate() {
            push_str(page, "0.7725 0.0902 0.1020 rg\n");
            write_rect(page, 0.0, 0.0, PAGE_W, 20.0, true);
            push_str(page, "1 1 1 rg\n");
            draw_text_wrapped_clipped(
                page,
                "F1",
                7.2,
                MARGIN_X,
                6.8,
                CONTENT_W - 90.0,
                &footer_text,
            );
            let page_label = format!("Página {} de {total_pages}", idx + 1);
            draw_text_aligned(
                page,
                "F1",
                7.2,
                PAGE_W - MARGIN_X - 88.0,
                6.8,
                88.0,
                TextAlign::Right,
                &page_label,
            );
        }

        assemble_pdf(&self.pages)
    }
}

fn assemble_pdf(page_streams: &[Vec<u8>]) -> Vec<u8> {
    let mut out = Vec::new();
    out.extend_from_slice(b"%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");

    // Objetos fijos: 1=Catalog, 2=Pages, 3=F1 Helvetica, 4=F2 Helvetica-Bold
    // Por cada página i: (5 + 2*i)=Page, (6 + 2*i)=Content stream
    let first_page_obj = 5usize;
    let total_objs = 4 + page_streams.len() * 2;
    let mut offsets = vec![0usize; total_objs + 1];

    offsets[1] = out.len();
    push_str(
        &mut out,
        "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    );

    offsets[2] = out.len();
    let mut kids = String::new();
    for i in 0..page_streams.len() {
        let page_id = first_page_obj + i * 2;
        if !kids.is_empty() {
            kids.push(' ');
        }
        let _ = write!(&mut kids, "{page_id} 0 R");
    }
    push_str(
        &mut out,
        &format!(
            "2 0 obj\n<< /Type /Pages /Kids [{kids}] /Count {} >>\nendobj\n",
            page_streams.len()
        ),
    );

    offsets[3] = out.len();
    push_str(
        &mut out,
        "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
    );

    offsets[4] = out.len();
    push_str(
        &mut out,
        "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
    );

    for (i, stream) in page_streams.iter().enumerate() {
        let page_id = first_page_obj + i * 2;
        let content_id = page_id + 1;

        offsets[page_id] = out.len();
        push_str(
            &mut out,
            &format!(
                "{page_id} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_W:.2} {PAGE_H:.2}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {content_id} 0 R >>\nendobj\n"
            ),
        );

        offsets[content_id] = out.len();
        push_str(
            &mut out,
            &format!(
                "{content_id} 0 obj\n<< /Length {} >>\nstream\n",
                stream.len()
            ),
        );
        out.extend_from_slice(stream);
        push_str(&mut out, "\nendstream\nendobj\n");
    }

    let xref_offset = out.len();
    push_str(&mut out, &format!("xref\n0 {}\n", total_objs + 1));
    push_str(&mut out, "0000000000 65535 f \n");
    for off in offsets.iter().skip(1) {
        let _ = writeln!(out_string_adapter(&mut out), "{off:010} 00000 n ");
    }
    push_str(
        &mut out,
        &format!(
            "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n",
            total_objs + 1
        ),
    );
    out
}

fn out_string_adapter(buf: &mut Vec<u8>) -> ByteWriter<'_> {
    ByteWriter(buf)
}

struct ByteWriter<'a>(&'a mut Vec<u8>);

impl std::fmt::Write for ByteWriter<'_> {
    fn write_str(&mut self, s: &str) -> std::fmt::Result {
        self.0.extend_from_slice(s.as_bytes());
        Ok(())
    }
}

fn push_str(buf: &mut Vec<u8>, s: &str) {
    buf.extend_from_slice(s.as_bytes());
}

fn write_rect(buf: &mut Vec<u8>, x: f32, y: f32, w: f32, h: f32, fill: bool) {
    let op = if fill { "f" } else { "S" };
    let _ = writeln!(
        out_string_adapter(buf),
        "{x:.2} {y:.2} {w:.2} {h:.2} re {op}"
    );
}

fn write_line(buf: &mut Vec<u8>, x1: f32, y1: f32, x2: f32, y2: f32) {
    let _ = writeln!(
        out_string_adapter(buf),
        "{x1:.2} {y1:.2} m {x2:.2} {y2:.2} l S"
    );
}

fn draw_isologo_white(buf: &mut Vec<u8>, ox: f32, oy: f32, scale: f32) {
    let roof = [
        (60.0f32, 12.0f32),
        (6.0, 54.0),
        (22.0, 54.0),
        (60.0, 24.0),
        (98.0, 54.0),
        (114.0, 54.0),
        (94.0, 38.4),
        (94.0, 14.0),
        (78.0, 14.0),
        (78.0, 26.0),
    ];
    push_str(buf, "1 1 1 rg\n");
    for (idx, (vx, vy)) in roof.iter().enumerate() {
        let px = ox + vx * scale;
        let py = oy + (96.0 - vy) * scale;
        let cmd = if idx == 0 { "m" } else { "l" };
        let _ = writeln!(out_string_adapter(buf), "{px:.2} {py:.2} {cmd}");
    }
    push_str(buf, "f\n");

    for (rx, ry, rw, rh) in [
        (40.0f32, 42.0f32, 40.0f32, 20.0f32),
        (16.0, 66.0, 42.0, 20.0),
        (62.0, 66.0, 42.0, 20.0),
    ] {
        write_rect(
            buf,
            ox + rx * scale,
            oy + (96.0 - (ry + rh)) * scale,
            rw * scale,
            rh * scale,
            true,
        );
    }
}

fn draw_text(buf: &mut Vec<u8>, font: &str, size: f32, x: f32, y: f32, text: &str) {
    let _ = write!(
        out_string_adapter(buf),
        "BT /{font} {size:.2} Tf {x:.2} {y:.2} Td ("
    );
    write_escaped_winansi(buf, text);
    push_str(buf, ") Tj ET\n");
}

#[allow(clippy::too_many_arguments)]
fn draw_text_aligned(
    buf: &mut Vec<u8>,
    font: &str,
    size: f32,
    x: f32,
    y: f32,
    max_w: f32,
    align: TextAlign,
    text: &str,
) {
    let est_w = estimate_text_width(text, size);
    let draw_x = match align {
        TextAlign::Left => x,
        TextAlign::Right => (x + max_w - est_w).max(x),
        TextAlign::Center => (x + (max_w - est_w) / 2.0).max(x),
    };
    draw_text(buf, font, size, draw_x, y, text);
}

fn draw_text_wrapped_clipped(
    buf: &mut Vec<u8>,
    font: &str,
    size: f32,
    x: f32,
    y: f32,
    max_w: f32,
    text: &str,
) {
    let lines = wrap_text(text, max_w, size);
    if let Some(first) = lines.first() {
        draw_text(buf, font, size, x, y, first);
    }
}

fn write_escaped_winansi(buf: &mut Vec<u8>, text: &str) {
    for ch in text.chars() {
        let byte = char_to_winansi(ch);
        match byte {
            b'\\' => push_str(buf, "\\\\"),
            b'(' => push_str(buf, "\\("),
            b')' => push_str(buf, "\\)"),
            b => buf.push(b),
        }
    }
}

fn char_to_winansi(ch: char) -> u8 {
    match ch {
        '\u{0020}'..='\u{007E}' => ch as u8,
        '\u{00A0}'..='\u{00FF}' => ch as u8,
        '\u{2022}' => 0x95, // viñeta •
        '\u{2013}' | '\u{2014}' => b'-',
        '\u{2018}' | '\u{2019}' => b'\'',
        '\u{201C}' | '\u{201D}' => b'"',
        _ => b' ',
    }
}

fn char_width_factor(ch: char) -> f32 {
    match ch {
        'i' | 'l' | 'I' | '!' | '.' | ',' | ':' | ';' | '|' | '\'' => 0.28,
        'f' | 'j' | 'r' | 't' | '(' | ')' | '[' | ']' | '-' => 0.36,
        'M' | 'W' | 'm' | 'w' | '%' | '@' | '&' => 0.84,
        'A'..='Z' | 'Á' | 'É' | 'Í' | 'Ó' | 'Ú' | 'Ü' | 'Ñ' => 0.67,
        ' ' => 0.30,
        _ => 0.56,
    }
}

fn estimate_text_width(text: &str, font_size: f32) -> f32 {
    text.chars().map(char_width_factor).sum::<f32>() * font_size
}

fn wrap_lines(lines: &[String], max_w: f32, font_size: f32) -> Vec<String> {
    let mut out = Vec::new();
    for line in lines {
        out.extend(wrap_text(line, max_w, font_size));
    }
    out
}

pub fn wrap_text(text: &str, max_w: f32, font_size: f32) -> Vec<String> {
    let mut result = Vec::new();
    for raw_line in text.split('\n') {
        let trimmed = raw_line.trim();
        if trimmed.is_empty() {
            result.push(String::new());
            continue;
        }
        let mut current = String::new();
        for word in trimmed.split_whitespace() {
            let candidate = if current.is_empty() {
                word.to_owned()
            } else {
                format!("{current} {word}")
            };
            if estimate_text_width(&candidate, font_size) <= max_w {
                current = candidate;
                continue;
            }
            if !current.is_empty() {
                result.push(current);
            }
            if estimate_text_width(word, font_size) <= max_w {
                current = word.to_owned();
            } else {
                // Corte seguro para palabras/códigos sin espacios más anchos que la columna.
                let mut chunk = String::new();
                for ch in word.chars() {
                    let mut probe = chunk.clone();
                    probe.push(ch);
                    if !chunk.is_empty() && estimate_text_width(&probe, font_size) > max_w {
                        result.push(chunk);
                        chunk = String::new();
                    }
                    chunk.push(ch);
                }
                current = chunk;
            }
        }
        if !current.is_empty() {
            result.push(current);
        }
    }
    if result.is_empty() {
        result.push(String::new());
    }
    result
}
