from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Image,
    LongTable,
    PageBreak,
    Paragraph,
    Preformatted,
    SimpleDocTemplate,
    Spacer,
    TableStyle,
)


ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "diploma_defense_full.pdf"
SCREENSHOTS_DIR = ROOT / "diploma_screenshots"
SOURCES = [
    ("Материал для защиты дипломной работы", ROOT / "DIPLOMA_DEFENSE_GUIDE_RU.md"),
    ("Полная справка по проекту", ROOT / "PROJECT_HELP_RU.md"),
]


def register_fonts():
    candidates = [
        (Path(r"C:\Windows\Fonts\arial.ttf"), Path(r"C:\Windows\Fonts\arialbd.ttf")),
        (Path(r"C:\Windows\Fonts\segoeui.ttf"), Path(r"C:\Windows\Fonts\segoeuib.ttf")),
    ]

    for regular, bold in candidates:
        if regular.exists() and bold.exists():
            pdfmetrics.registerFont(TTFont("DocRegular", str(regular)))
            pdfmetrics.registerFont(TTFont("DocBold", str(bold)))
            return "DocRegular", "DocBold"

    return "Helvetica", "Helvetica-Bold"


def clean_inline(text):
    text = text.replace("**", "").replace("`", "")
    return escape(text)


def split_code_line(line, limit=105):
    if len(line) <= limit:
        return [line]

    chunks = []
    current = line
    while len(current) > limit:
        cut = current.rfind(" ", 0, limit)
        if cut < limit // 2:
            cut = limit
        chunks.append(current[:cut])
        current = current[cut:].lstrip()
    if current:
        chunks.append(current)
    return chunks


def make_table(rows, styles, page_width):
    column_count = max(len(row) for row in rows)
    normalized_rows = []

    for row in rows:
        padded = row + [""] * (column_count - len(row))
        normalized_rows.append([Paragraph(clean_inline(cell.strip()), styles["table_cell"]) for cell in padded])

    widths = [page_width / column_count] * column_count
    table = LongTable(normalized_rows, colWidths=widths, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("FONTNAME", (0, 0), (-1, 0), styles["bold_font"]),
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#edf2f7")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#111827")),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#cbd5e1")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    return table


def flush_paragraph(buffer, story, style):
    if not buffer:
        return
    text = " ".join(part.strip() for part in buffer if part.strip())
    if text:
        story.append(Paragraph(clean_inline(text), style))
        story.append(Spacer(1, 1.4 * mm))
    buffer.clear()


def parse_table(lines, index):
    rows = []
    while index < len(lines):
        line = lines[index].strip()
        if not line.startswith("|") or not line.endswith("|"):
            break
        cells = [cell.strip() for cell in line.strip("|").split("|")]
        if cells and all(set(cell.replace(" ", "")) <= {"-"} for cell in cells):
            index += 1
            continue
        rows.append(cells)
        index += 1
    return rows, index


def add_markdown(story, title, path, styles, page_width):
    if not path.exists():
        story.append(Paragraph(f"Файл не найден: {escape(str(path))}", styles["body"]))
        return

    story.append(Paragraph(escape(title), styles["section_title"]))
    story.append(Spacer(1, 4 * mm))

    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    paragraph = []
    in_code = False
    code_lines = []
    index = 0

    while index < len(lines):
        raw_line = lines[index]
        line = raw_line.rstrip()
        stripped = line.strip()

        if stripped.startswith("```"):
            flush_paragraph(paragraph, story, styles["body"])
            if in_code:
                wrapped = []
                for code_line in code_lines:
                    wrapped.extend(split_code_line(code_line))
                story.append(Preformatted("\n".join(wrapped) or " ", styles["code"]))
                story.append(Spacer(1, 1.8 * mm))
                code_lines = []
                in_code = False
            else:
                in_code = True
            index += 1
            continue

        if in_code:
            code_lines.append(line)
            index += 1
            continue

        if not stripped or stripped == "---":
            flush_paragraph(paragraph, story, styles["body"])
            index += 1
            continue

        if stripped.startswith("|") and stripped.endswith("|"):
            flush_paragraph(paragraph, story, styles["body"])
            rows, index = parse_table(lines, index)
            if rows:
                story.append(make_table(rows, styles, page_width))
                story.append(Spacer(1, 2.4 * mm))
            continue

        if stripped.startswith("#"):
            flush_paragraph(paragraph, story, styles["body"])
            level = len(stripped) - len(stripped.lstrip("#"))
            heading = stripped[level:].strip()
            if level == 1:
                story.append(Paragraph(clean_inline(heading), styles["h1"]))
            elif level == 2:
                story.append(Paragraph(clean_inline(heading), styles["h2"]))
            else:
                story.append(Paragraph(clean_inline(heading), styles["h3"]))
            story.append(Spacer(1, 1.6 * mm))
            index += 1
            continue

        if stripped.startswith(">"):
            flush_paragraph(paragraph, story, styles["body"])
            story.append(Paragraph(clean_inline(stripped.lstrip("> ").strip()), styles["quote"]))
            story.append(Spacer(1, 1.4 * mm))
            index += 1
            continue

        if stripped.startswith("- ") or stripped.startswith("* "):
            flush_paragraph(paragraph, story, styles["body"])
            story.append(Paragraph(f"• {clean_inline(stripped[2:].strip())}", styles["body"]))
            story.append(Spacer(1, 0.7 * mm))
            index += 1
            continue

        numbered = False
        parts = stripped.split(". ", 1)
        if len(parts) == 2 and parts[0].isdigit():
            flush_paragraph(paragraph, story, styles["body"])
            story.append(Paragraph(f"{parts[0]}. {clean_inline(parts[1])}", styles["body"]))
            story.append(Spacer(1, 0.7 * mm))
            numbered = True

        if not numbered:
            paragraph.append(stripped)

        index += 1

    flush_paragraph(paragraph, story, styles["body"])


def add_screenshots(story, styles, page_width, page_height):
    story.append(PageBreak())
    story.append(Paragraph("Скриншоты проекта", styles["section_title"]))
    story.append(Spacer(1, 4 * mm))

    screenshots = []
    if SCREENSHOTS_DIR.exists():
        screenshots = sorted(
            path
            for path in SCREENSHOTS_DIR.iterdir()
            if path.suffix.lower() in {".png", ".jpg", ".jpeg"}
        )

    if not screenshots:
        story.append(Paragraph("В папке diploma_screenshots пока нет изображений.", styles["body"]))
        return

    max_height = page_height - 58 * mm
    for index, path in enumerate(screenshots, start=1):
        if index > 1:
            story.append(PageBreak())

        caption = f"Скриншот {index}: {path.name}"
        story.append(Paragraph(escape(caption), styles["h2"]))
        story.append(Spacer(1, 2 * mm))

        image = Image(str(path))
        scale = min(page_width / image.imageWidth, max_height / image.imageHeight)
        image.drawWidth = image.imageWidth * scale
        image.drawHeight = image.imageHeight * scale
        story.append(image)


def main():
    regular_font, bold_font = register_fonts()
    base_styles = getSampleStyleSheet()
    page_width = A4[0] - 28 * mm
    page_height = A4[1] - 24 * mm

    styles = {
        "bold_font": bold_font,
        "title": ParagraphStyle(
            "Title",
            parent=base_styles["Title"],
            fontName=bold_font,
            fontSize=20,
            leading=24,
            spaceAfter=8,
        ),
        "section_title": ParagraphStyle(
            "SectionTitle",
            parent=base_styles["Heading1"],
            fontName=bold_font,
            fontSize=17,
            leading=21,
            spaceAfter=6,
        ),
        "h1": ParagraphStyle(
            "H1",
            parent=base_styles["Heading1"],
            fontName=bold_font,
            fontSize=15,
            leading=19,
            spaceBefore=6,
            spaceAfter=4,
        ),
        "h2": ParagraphStyle(
            "H2",
            parent=base_styles["Heading2"],
            fontName=bold_font,
            fontSize=12.5,
            leading=16,
            spaceBefore=5,
            spaceAfter=3,
        ),
        "h3": ParagraphStyle(
            "H3",
            parent=base_styles["Heading3"],
            fontName=bold_font,
            fontSize=10.5,
            leading=14,
            spaceBefore=4,
            spaceAfter=2,
        ),
        "body": ParagraphStyle(
            "Body",
            parent=base_styles["BodyText"],
            fontName=regular_font,
            fontSize=9.1,
            leading=12.2,
            wordWrap="CJK",
        ),
        "quote": ParagraphStyle(
            "Quote",
            parent=base_styles["BodyText"],
            fontName=regular_font,
            fontSize=9,
            leading=12,
            leftIndent=5 * mm,
            rightIndent=5 * mm,
            textColor=colors.HexColor("#374151"),
            borderColor=colors.HexColor("#cbd5e1"),
            borderWidth=0.5,
            borderPadding=4,
            wordWrap="CJK",
        ),
        "table_cell": ParagraphStyle(
            "TableCell",
            parent=base_styles["BodyText"],
            fontName=regular_font,
            fontSize=7.2,
            leading=9,
            wordWrap="CJK",
        ),
        "code": ParagraphStyle(
            "Code",
            parent=base_styles["Code"],
            fontName=regular_font,
            fontSize=7.4,
            leading=9.2,
            leftIndent=2 * mm,
        ),
    }

    doc = SimpleDocTemplate(
        str(OUTPUT),
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
        title="SQL Database Lab: полный материал для защиты",
        author="Codex",
    )

    story = [
        Paragraph("SQL Database Lab", styles["title"]),
        Paragraph("Полный материал для защиты дипломной работы", styles["h2"]),
        Spacer(1, 5 * mm),
    ]

    for index, (title, path) in enumerate(SOURCES):
        if index:
            story.append(PageBreak())
        add_markdown(story, title, path, styles, page_width)

    add_screenshots(story, styles, page_width, page_height)

    doc.build(story)
    print(OUTPUT)


if __name__ == "__main__":
    main()
