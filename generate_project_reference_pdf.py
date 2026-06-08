import datetime as dt
import json
import re
import subprocess
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import LongTable, Paragraph, Preformatted, SimpleDocTemplate, Spacer, TableStyle


ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / 'project_reference_full.pdf'


def register_fonts():
    candidates = [
        (Path(r'C:\Windows\Fonts\arial.ttf'), Path(r'C:\Windows\Fonts\arialbd.ttf')),
        (Path(r'C:\Windows\Fonts\segoeui.ttf'), Path(r'C:\Windows\Fonts\segoeuib.ttf')),
    ]

    for regular, bold in candidates:
        if regular.exists() and bold.exists():
            pdfmetrics.registerFont(TTFont('DocRegular', str(regular)))
            pdfmetrics.registerFont(TTFont('DocBold', str(bold)))
            return 'DocRegular', 'DocBold'

    return 'Helvetica', 'Helvetica-Bold'


def run_command(command):
    proc = subprocess.run(
        command,
        cwd=ROOT,
        text=True,
        encoding='utf-8',
        errors='replace',
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    output = proc.stdout.strip()
    lines = [line for line in output.splitlines() if line.strip()]
    return {
        'command': ' '.join(command),
        'code': proc.returncode,
        'tail': '\n'.join(lines[-14:]) if lines else '(no output)',
        'output': output,
    }


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def count_lines(relative_path):
    path = ROOT / relative_path
    if not path.exists():
        return 0
    return path.read_text(encoding='utf-8', errors='replace').count('\n') + 1


def parse_audit_summary(audit_output):
    match = re.search(r'(\d+) vulnerabilities? \(([^\)]+)\)', audit_output)
    if match:
        return f"{match.group(1)} vulnerabilities ({match.group(2)})"
    if 'found 0 vulnerabilities' in audit_output.lower():
        return '0 vulnerabilities'
    return 'audit summary was not parsed'


def add_heading(story, text, style):
    story.append(Paragraph(escape(text), style))
    story.append(Spacer(1, 2.2 * mm))


def add_paragraph(story, text, style):
    story.append(Paragraph(escape(text).replace('\n', '<br/>'), style))
    story.append(Spacer(1, 1.6 * mm))


def add_bullets(story, items, style):
    for item in items:
        story.append(Paragraph(f"• {escape(item)}", style))
    story.append(Spacer(1, 1.6 * mm))


def make_table(rows, fonts, widths):
    regular_font, bold_font = fonts
    table = LongTable(rows, colWidths=widths, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ('FONTNAME', (0, 0), (-1, 0), bold_font),
                ('FONTNAME', (0, 1), (-1, -1), regular_font),
                ('FONTSIZE', (0, 0), (-1, -1), 8),
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#eef2f7')),
                ('GRID', (0, 0), (-1, -1), 0.25, colors.HexColor('#c3ccd8')),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('LEFTPADDING', (0, 0), (-1, -1), 4),
                ('RIGHTPADDING', (0, 0), (-1, -1), 4),
                ('TOPPADDING', (0, 0), (-1, -1), 3),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
            ]
        )
    )
    return table


def main():
    regular_font, bold_font = register_fonts()
    styles = getSampleStyleSheet()

    title = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontName=bold_font,
        fontSize=18,
        leading=22,
        spaceAfter=8,
    )
    h1 = ParagraphStyle(
        'DocH1',
        parent=styles['Heading2'],
        fontName=bold_font,
        fontSize=13,
        leading=16,
        spaceBefore=6,
        spaceAfter=4,
    )
    body = ParagraphStyle(
        'DocBody',
        parent=styles['BodyText'],
        fontName=regular_font,
        fontSize=9.2,
        leading=12.3,
        wordWrap='CJK',
    )
    code = ParagraphStyle(
        'DocCode',
        parent=styles['Code'],
        fontName=regular_font,
        fontSize=8,
        leading=10,
        wordWrap='CJK',
    )
    small = ParagraphStyle(
        'DocSmall',
        parent=body,
        fontSize=8,
        textColor=colors.HexColor('#5d6673'),
    )

    package_data = read_json(ROOT / 'package.json')
    lint_check = run_command(['npm.cmd', 'run', 'lint'])
    test_check = run_command(['npm.cmd', 'test'])
    build_check = run_command(['npm.cmd', 'run', 'build'])
    audit_check = run_command(['npm.cmd', 'audit', '--omit=dev', '--audit-level=moderate'])

    module_purpose = {
        'server/index.js': 'Express API: health, table list, schema, query execution, CSV import, static build serving.',
        'server/database.js': 'SQLite layer: schema, seed from people_data.csv, read-only query execution, import persistence.',
        'src/App.js': 'Global Material UI theme, light/dark palette, glass-style tokens, app shell.',
        'src/index.js': 'React entry point and Redux provider setup.',
        'src/components/Navbar.jsx': 'Sticky top navigation and color mode switch.',
        'src/components/Main.jsx': 'Main workspace layout: SQL editor, examples, result area.',
        'src/components/SQLEditor.jsx': 'Manual SQL editor with reset/run commands.',
        'src/components/SQLQueries.jsx': 'Ready SELECT examples for the people table.',
        'src/components/Result.jsx': 'Result workspace: table sidebar, DataGrid, CSV import/export, history, diagnostics.',
        'src/lib/sqlRuntime.js': 'Frontend API client and CSV normalization helpers.',
        'src/lib/gridUtils.js': 'Transforms API rows into MUI DataGrid rows and columns.',
        'src/reducers/query.js': 'Redux query request state with runId for repeated identical submissions.',
        'src/actions/query.js': 'Redux action creators for query submission and reset.',
        'src/lib/sqlRuntime.test.js': 'Unit tests for table-name validation and CSV column normalization.',
        'src/reducers/query.test.js': 'Unit tests for query reducer and repeated execution behavior.',
        'public/people_data.csv': 'Seed dataset for the people table.',
    }

    files_table = [['File', 'LOC', 'Purpose']]
    for path, purpose in module_purpose.items():
        files_table.append([path, str(count_lines(path)), purpose])

    status_rows = [
        ['Command', 'Exit code', 'Result'],
        [lint_check['command'], str(lint_check['code']), 'PASS' if lint_check['code'] == 0 else 'FAIL'],
        [test_check['command'], str(test_check['code']), 'PASS' if test_check['code'] == 0 else 'FAIL'],
        [build_check['command'], str(build_check['code']), 'PASS' if build_check['code'] == 0 else 'FAIL'],
        [audit_check['command'], str(audit_check['code']), 'WARN/FAIL' if audit_check['code'] else 'PASS'],
    ]

    dependencies = [f"{name}: {version}" for name, version in sorted(package_data.get('dependencies', {}).items())]
    scripts = [f"{name}: {command}" for name, command in package_data.get('scripts', {}).items()]

    doc = SimpleDocTemplate(
        str(OUTPUT),
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
        title='Справка по проекту SQL Database Lab',
        author='Codex',
    )
    story = []

    add_heading(story, 'Справка по проекту SQL Database Lab', title)
    add_paragraph(
        story,
        f"Дата формирования: {dt.datetime.now().astimezone().isoformat(timespec='seconds')}\n"
        f"Рабочая директория: {ROOT}\n"
        f"Файл отчета: {OUTPUT.name}",
        small,
    )

    add_heading(story, '1. Краткое описание', h1)
    add_paragraph(
        story,
        'SQL Database Lab — это fullstack-приложение для демонстрации SQL-запросов над учебной таблицей people. '
        'Frontend написан на React + Redux + Material UI, backend построен на Node.js + Express, '
        'а данные хранятся в локальной SQLite-базе через better-sqlite3. '
        'Система поддерживает выполнение read-only SQL, просмотр результата в таблице, импорт CSV в новую таблицу '
        'и экспорт текущего результата в CSV.',
        body,
    )

    add_heading(story, '2. Назначение для дипломной работы', h1)
    add_bullets(
        story,
        [
            'Показать связку frontend + backend API + настоящая база данных SQLite.',
            'Продемонстрировать выполнение SQL-запросов в контролируемом безопасном режиме.',
            'Показать работу с табличными данными: выбор таблицы, выполнение SELECT, импорт и экспорт CSV.',
            'Использовать проект как учебный стенд для преподавателя или студента при объяснении SQL.',
        ],
        body,
    )

    add_heading(story, '3. Технологический стек', h1)
    add_bullets(story, dependencies, body)

    add_heading(story, '4. Скрипты запуска', h1)
    add_bullets(story, scripts, body)

    add_heading(story, '5. Архитектура', h1)
    add_paragraph(
        story,
        'Архитектура разделена на три слоя: React UI, frontend API-client и Express/SQLite backend. '
        'React не выполняет SQL самостоятельно: он отправляет запросы в backend, а backend валидирует и выполняет их в SQLite. '
        'Локальная база создается автоматически в server/data/sql_database_lab.sqlite и наполняется данными из public/people_data.csv.',
        body,
    )
    story.append(make_table(files_table, (regular_font, bold_font), [48 * mm, 12 * mm, 110 * mm]))
    story.append(Spacer(1, 2 * mm))

    add_heading(story, '6. API backend', h1)
    add_bullets(
        story,
        [
            'GET /api/health — проверка состояния backend и путь к SQLite-файлу.',
            'GET /api/tables — список пользовательских таблиц и количество строк.',
            'GET /api/tables/:tableName — все строки выбранной таблицы.',
            'GET /api/tables/:tableName/schema — схема выбранной таблицы.',
            'POST /api/query — выполнение SELECT/WITH SQL-запроса.',
            'POST /api/tables/import — создание или замена таблицы из CSV-данных.',
        ],
        body,
    )

    add_heading(story, '7. Пользовательские сценарии', h1)
    add_paragraph(
        story,
        'Сценарий выполнения SQL:\n'
        '1. Пользователь вводит запрос в SQLEditor и нажимает "Выполнить запрос".\n'
        '2. Redux сохраняет query request с runId, поэтому одинаковый запрос можно запускать повторно.\n'
        '3. Result отправляет запрос через sqlRuntime в POST /api/query.\n'
        '4. Backend проверяет read-only режим и выполняет запрос в SQLite.\n'
        '5. Результат отображается в MUI DataGrid и записывается в историю.',
        body,
    )
    add_paragraph(
        story,
        'Сценарий импорта CSV:\n'
        '1. Пользователь выбирает CSV-файл.\n'
        '2. PapaParse читает файл на frontend.\n'
        '3. Колонки нормализуются в безопасные SQL-идентификаторы.\n'
        '4. Backend валидирует имя таблицы и создает таблицу в SQLite.\n'
        '5. Новая таблица появляется в боковом списке.',
        body,
    )
    add_paragraph(
        story,
        'Сценарий экспорта CSV:\n'
        '1. Текущие строки результата сериализуются через Papa.unparse.\n'
        '2. Browser Blob API формирует CSV-файл.\n'
        '3. Пользователь скачивает результат с именем текущей таблицы.',
        body,
    )

    add_heading(story, '8. Устойчивость и безопасность', h1)
    add_bullets(
        story,
        [
            'SQL-редактор ограничен read-only запросами: SELECT и WITH без дополнительных statement через точку с запятой.',
            'Backend дополнительно проверяет, что подготовленный SQLite statement реально возвращает строки.',
            'Имена таблиц и колонок валидируются регулярным выражением [A-Za-z_][A-Za-z0-9_]*.',
            'Повторный запуск того же самого SQL-запроса работает за счет поля runId в Redux-состоянии.',
            'Импортированные CSV-таблицы сохраняются в SQLite и не пропадают после перезагрузки страницы.',
            'Ошибки backend/API отображаются во вкладке диагностики и через toast-уведомления.',
        ],
        body,
    )

    add_heading(story, '9. UI/UX', h1)
    add_bullets(
        story,
        [
            'Интерфейс выполнен как рабочая панель: сверху SQL-редактор, ниже область результатов.',
            'Слева в результате находится список SQLite-таблиц; сейчас базовая таблица — people.',
            'Вкладки результата разделяют таблицу, историю запросов и диагностику ошибок.',
            'Доступны светлая и темная темы, состояние темы хранится в localStorage.',
            'Готовые SQL-примеры можно раскрыть и скопировать в буфер обмена.',
        ],
        body,
    )

    add_heading(story, '10. Проверки качества', h1)
    story.append(make_table(status_rows, (regular_font, bold_font), [82 * mm, 20 * mm, 68 * mm]))
    story.append(Spacer(1, 2 * mm))
    add_paragraph(story, f"npm audit summary: {parse_audit_summary(audit_check['output'])}", body)
    add_paragraph(story, 'Последние строки npm test:', body)
    story.append(Preformatted(test_check['tail'], code))
    story.append(Spacer(1, 2 * mm))
    add_paragraph(story, 'Последние строки npm run build:', body)
    story.append(Preformatted(build_check['tail'], code))
    story.append(Spacer(1, 2 * mm))

    add_heading(story, '11. Ограничения текущей версии', h1)
    add_bullets(
        story,
        [
            'Нет авторизации, ролей пользователей и журнала действий.',
            'Нет e2e-тестов для браузерных сценариев импорта, экспорта и выполнения запросов.',
            'react-scripts 5 остается legacy toolchain и дает транзитивные npm audit предупреждения.',
            'SQLite подходит для локального стенда; для многопользовательского production лучше PostgreSQL или MySQL.',
        ],
        body,
    )

    add_heading(story, '12. Рекомендации для развития', h1)
    add_bullets(
        story,
        [
            'Добавить авторизацию и роли: администратор, преподаватель, студент.',
            'Добавить журнал операций: выполнение SQL, импорт CSV, экспорт CSV, ошибки.',
            'Добавить e2e-тесты Playwright для основных пользовательских сценариев.',
            'Подготовить ER-диаграмму, use-case диаграмму и диаграмму компонентов для дипломной записки.',
            'Рассмотреть миграцию с CRA/react-scripts на Vite после стабилизации дипломной версии.',
        ],
        body,
    )

    add_heading(story, '13. Команды запуска', h1)
    story.append(
        Preformatted(
            'npm install\n'
            'npm run server\n'
            'npm start\n'
            'npm run lint\n'
            'npm test\n'
            'npm run build',
            code,
        )
    )
    story.append(Spacer(1, 2 * mm))

    add_paragraph(
        story,
        'Итог: проект находится на стадии fullstack MVP+, готовой для демонстрации и дальнейшего оформления дипломной документации. '
        'Главная ценность версии — понятная архитектура, настоящая SQLite-база, безопасное выполнение SQL и базовые проверки качества.',
        body,
    )

    doc.build(story)
    print(str(OUTPUT))


if __name__ == '__main__':
    main()
