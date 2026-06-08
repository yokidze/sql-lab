import datetime as dt
import subprocess
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    LongTable,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    TableStyle,
)


ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "evidence_report_diploma_project.pdf"


def run(args: list[str]) -> str:
    return subprocess.check_output(args, cwd=ROOT, text=True, encoding="utf-8", errors="replace").strip()


def register_fonts() -> tuple[str, str]:
    arial = Path(r"C:\Windows\Fonts\arial.ttf")
    arial_bold = Path(r"C:\Windows\Fonts\arialbd.ttf")
    if arial.exists() and arial_bold.exists():
        pdfmetrics.registerFont(TTFont("ArialUnicode", str(arial)))
        pdfmetrics.registerFont(TTFont("ArialUnicodeBold", str(arial_bold)))
        return "ArialUnicode", "ArialUnicodeBold"
    return "Helvetica", "Helvetica-Bold"


def parse_commits(raw: str) -> list[dict]:
    commits = []
    for line in raw.splitlines():
        parts = line.split("|")
        if len(parts) < 6:
            continue
        commits.append(
            {
                "hash": parts[0],
                "date": parts[1],
                "author": parts[2],
                "email": parts[3],
                "subject": parts[4],
                "parents": parts[5],
            }
        )
    return commits


def parse_numstat(raw: str) -> list[dict]:
    rows = []
    for line in raw.splitlines():
        parts = line.split("\t")
        if len(parts) != 3:
            continue
        a, d, f = parts
        rows.append({"add": a, "del": d, "file": f})
    return rows


def sum_numstat(rows: list[dict], exclude_noise: bool = False) -> tuple[int, int]:
    add_total = 0
    del_total = 0
    for r in rows:
        if r["add"] == "-" or r["del"] == "-":
            continue
        if exclude_noise:
            f = r["file"].lower()
            if f == "package-lock.json":
                continue
            if f == "readme.md":
                continue
            if f.endswith((".png", ".jpg", ".jpeg", ".gif", ".svg")):
                continue
        add_total += int(r["add"])
        del_total += int(r["del"])
    return add_total, del_total


def make_long_table(data, col_widths, body_font, header_font, font_size=8):
    t = LongTable(data, colWidths=col_widths, repeatRows=1)
    t.setStyle(
        TableStyle(
            [
                ("FONTNAME", (0, 0), (-1, 0), header_font),
                ("FONTNAME", (0, 1), (-1, -1), body_font),
                ("FONTSIZE", (0, 0), (-1, -1), font_size),
                ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    return t


def main():
    body_font, header_font = register_fonts()
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle(
        "H1",
        parent=styles["Heading1"],
        fontName=header_font,
        fontSize=16,
        leading=20,
        spaceAfter=8,
    )
    h2 = ParagraphStyle(
        "H2",
        parent=styles["Heading2"],
        fontName=header_font,
        fontSize=12,
        leading=15,
        spaceBefore=8,
        spaceAfter=4,
    )
    body = ParagraphStyle(
        "Body",
        parent=styles["BodyText"],
        fontName=body_font,
        fontSize=9,
        leading=12,
        wordWrap="CJK",
    )
    mono = ParagraphStyle(
        "Mono",
        parent=styles["Code"],
        fontName=body_font,
        fontSize=8,
        leading=10,
        wordWrap="CJK",
    )

    remote_v = run(["git", "remote", "-v"])
    shortlog = run(["git", "shortlog", "-sne", "--all"])
    commit_count = run(["git", "rev-list", "--count", "--all"])
    graph = run(["git", "log", "--graph", "--decorate", "--oneline", "--all"])
    all_commits_raw = run(
        [
            "git",
            "log",
            "--reverse",
            "--date=iso-strict",
            "--pretty=format:%H|%ad|%an|%ae|%s|%P",
            "--all",
        ]
    )
    all_commits = parse_commits(all_commits_raw)

    merges_with_source = run(
        [
            "git",
            "log",
            "--all",
            "--grep=aryamitra06/atlan-sql-editor",
            "--date=iso-strict",
            "--pretty=format:%H|%ad|%an|%s",
        ]
    )

    fl_commits = [c for c in all_commits if c["email"].lower() == "sqlfqs@gmail.com"]

    fl_rows_all = parse_numstat(
        run(
            [
                "git",
                "log",
                "--all",
                "--author=sqlfqs@gmail.com",
                "--numstat",
                "--format=tformat:",
            ]
        )
    )
    fl_all_add, fl_all_del = sum_numstat(fl_rows_all, exclude_noise=False)
    fl_clean_add, fl_clean_del = sum_numstat(fl_rows_all, exclude_noise=True)

    ary_rows_all = parse_numstat(
        run(
            [
                "git",
                "log",
                "--all",
                "--author=Aryamitra Chaudhuri",
                "--numstat",
                "--format=tformat:",
            ]
        )
    )
    ary_all_add, ary_all_del = sum_numstat(ary_rows_all, exclude_noise=False)
    ary_clean_add, ary_clean_del = sum_numstat(ary_rows_all, exclude_noise=True)

    now = dt.datetime.now().astimezone()

    doc = SimpleDocTemplate(
        str(OUTPUT),
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
        title="Доказательства происхождения проекта",
        author="Codex",
    )

    story = []
    story.append(Paragraph("Доказательный отчёт по проекту (Git Forensics)", h1))
    story.append(
        Paragraph(
            f"Дата генерации: {now.isoformat(timespec='seconds')}<br/>"
            f"Папка проекта: {ROOT}",
            body,
        )
    )
    story.append(Spacer(1, 6))

    story.append(Paragraph("1) Итоговый вывод", h2))
    story.append(
        Paragraph(
            "Репозиторий содержит непрерывную историю исходного проекта автора Aryamitra (2022), "
            "а затем доработки пользователя с email sqlfqs@gmail.com (2025). "
            "Это подтверждается родительскими ссылками коммитов и merge-коммитами с упоминанием "
            "репозитория aryamitra06/atlan-sql-editor.",
            body,
        )
    )
    story.append(Spacer(1, 6))

    story.append(Paragraph("2) Базовые метаданные", h2))
    story.append(Paragraph(f"Всего коммитов (all branches): {commit_count}", body))
    story.append(Paragraph("Remote:", body))
    story.append(Paragraph(remote_v.replace("\n", "<br/>"), mono))
    story.append(Paragraph("Распределение по авторам:", body))
    story.append(Paragraph(shortlog.replace("\n", "<br/>"), mono))
    story.append(Spacer(1, 6))

    story.append(Paragraph("3) Прямые доказательства происхождения", h2))
    story.append(
        Paragraph(
            "Merge-коммиты с текстом 'aryamitra06/atlan-sql-editor':",
            body,
        )
    )
    story.append(Paragraph(merges_with_source.replace("\n", "<br/>"), mono))
    story.append(Spacer(1, 4))
    story.append(Paragraph("Граф истории (git log --graph --decorate --oneline --all):", body))
    story.append(Paragraph(graph.replace("\n", "<br/>"), mono))

    story.append(PageBreak())
    story.append(Paragraph("4) Полная хронология всех изменений", h2))
    commits_table = [["Дата", "Хэш", "Автор", "Email", "Сообщение", "Родители"]]
    for c in all_commits:
        commits_table.append(
            [
                c["date"],
                c["hash"][:10],
                c["author"],
                c["email"],
                c["subject"],
                c["parents"][:26] + ("..." if len(c["parents"]) > 26 else ""),
            ]
        )
    story.append(
        make_long_table(
            commits_table,
            col_widths=[28 * mm, 20 * mm, 28 * mm, 38 * mm, 40 * mm, 28 * mm],
            body_font=body_font,
            header_font=header_font,
            font_size=7,
        )
    )

    story.append(PageBreak())
    story.append(Paragraph("5) Что сделал одногруппник (email sqlfqs@gmail.com)", h2))
    story.append(
        Paragraph(
            f"Суммарно по всем его коммитам: +{fl_all_add} / -{fl_all_del} строк (включая package-lock и служебный шум).<br/>"
            f"После исключения package-lock/README/бинарников: +{fl_clean_add} / -{fl_clean_del}.",
            body,
        )
    )
    story.append(
        Paragraph(
            f"Для сравнения, у Aryamitra: +{ary_all_add} / -{ary_all_del} (сырые), "
            f"+{ary_clean_add} / -{ary_clean_del} (очищенные).",
            body,
        )
    )
    story.append(Spacer(1, 5))

    fl_table = [["Дата", "Хэш", "Автор", "Сообщение", "Родитель"]]
    for c in fl_commits:
        fl_table.append([c["date"], c["hash"][:10], c["author"], c["subject"], c["parents"][:10]])
    story.append(
        make_long_table(
            fl_table,
            col_widths=[34 * mm, 20 * mm, 26 * mm, 72 * mm, 24 * mm],
            body_font=body_font,
            header_font=header_font,
            font_size=8,
        )
    )

    for c in fl_commits:
        story.append(Spacer(1, 6))
        story.append(Paragraph(f"Коммит {c['hash'][:10]} — {c['date']} — {c['subject']}", h2))
        name_status = run(["git", "show", "--name-status", "--format=tformat:", "-n", "1", c["hash"]])
        numstat = run(["git", "show", "--numstat", "--format=tformat:", "-n", "1", c["hash"]])
        story.append(Paragraph("Изменённые файлы:", body))
        story.append(Paragraph(name_status.replace("\n", "<br/>"), mono))
        story.append(Paragraph("Статистика по файлам:", body))
        story.append(Paragraph(numstat.replace("\n", "<br/>"), mono))

    story.append(PageBreak())
    story.append(Paragraph("6) Внешние ссылки для верификации", h2))
    links = [
        "https://github.com/fl1nkty/Diploma_Rasul",
        "https://github.com/fl1nkty/Diploma_Rasul/commits/main/",
        "https://github.com/fl1nkty/Diploma_Rasul/commit/8cc23465d8bbaac45aba6f5b1f3d1bc453191745",
        "https://github.com/fl1nkty/Diploma_Rasul/commit/e8c02514d28f2fb69d7218425d9a19f8dde22977",
        "https://github.com/aryamitra06/atlan-sql-editor",
    ]
    for link in links:
        story.append(Paragraph(link, mono))

    doc.build(story)
    print(str(OUTPUT))


if __name__ == "__main__":
    main()
