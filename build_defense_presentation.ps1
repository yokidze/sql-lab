$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$template = "c:\Users\666\Downloads\5.pptx"
$output = Join-Path $root "SQL_Database_Lab_defense_presentation.pptx"
$mainScreenshot = Join-Path $root "diploma_screenshots\01_main_screen.png"

function Rgb([int]$r, [int]$g, [int]$b) {
  return $r + ($g * 256) + ($b * 65536)
}

$black = Rgb 24 24 27
$dark = Rgb 39 31 27
$orange = Rgb 245 158 11
$muted = Rgb 82 82 91
$white = Rgb 255 255 255
$light = Rgb 248 250 252
$line = Rgb 214 202 190

function Add-TextBox($slide, [string]$text, [double]$left, [double]$top, [double]$width, [double]$height, [double]$size, [bool]$bold = $false, [int]$color = $black, [string]$font = "Poppins") {
  $shape = $slide.Shapes.AddTextbox(1, $left, $top, $width, $height)
  $shape.TextFrame.MarginLeft = 0
  $shape.TextFrame.MarginRight = 0
  $shape.TextFrame.MarginTop = 0
  $shape.TextFrame.MarginBottom = 0
  $shape.TextFrame.WordWrap = -1
  $shape.TextFrame.TextRange.Text = $text
  $shape.TextFrame.TextRange.Font.Name = $font
  $shape.TextFrame.TextRange.Font.Size = $size
  $shape.TextFrame.TextRange.Font.Color.RGB = $color
  if ($bold) { $shape.TextFrame.TextRange.Font.Bold = -1 }
  return $shape
}

function Add-Title($slide, [string]$title, [string]$section = "") {
  Add-TextBox $slide $title 92 58 1040 48 30 $true $black | Out-Null
  $bar = $slide.Shapes.AddShape(1, 92, 116, 118, 7)
  $bar.Fill.ForeColor.RGB = $orange
  $bar.Line.Visible = 0
  if ($section) {
    Add-TextBox $slide $section 1180 64 160 28 14 $true $orange | Out-Null
  }
}

function Add-Bullets($slide, [string[]]$items, [double]$left, [double]$top, [double]$width, [double]$height, [double]$size = 21) {
  $text = ($items | ForEach-Object { "• $_" }) -join "`r"
  $shape = Add-TextBox $slide $text $left $top $width $height $size $false $dark
  $shape.TextFrame.TextRange.ParagraphFormat.SpaceAfter = 8
  return $shape
}

function Add-Panel($slide, [double]$left, [double]$top, [double]$width, [double]$height, [int]$fill = $light) {
  $shape = $slide.Shapes.AddShape(1, $left, $top, $width, $height)
  $shape.Fill.ForeColor.RGB = $fill
  $shape.Line.ForeColor.RGB = $line
  $shape.Line.Weight = 1.25
  return $shape
}

function Add-Card($slide, [string]$title, [string]$body, [double]$left, [double]$top, [double]$width, [double]$height) {
  Add-Panel $slide $left $top $width $height | Out-Null
  Add-TextBox $slide $title ($left + 20) ($top + 18) ($width - 40) 28 18 $true $orange | Out-Null
  Add-TextBox $slide $body ($left + 20) ($top + 58) ($width - 40) ($height - 74) 16 $false $dark | Out-Null
}

function Add-CodeBox($slide, [string]$code, [double]$left, [double]$top, [double]$width, [double]$height) {
  $box = Add-Panel $slide $left $top $width $height (Rgb 31 41 55)
  $box.Line.ForeColor.RGB = Rgb 75 85 99
  $shape = Add-TextBox $slide $code ($left + 18) ($top + 16) ($width - 36) ($height - 32) 13 $false $white "Consolas"
  return $shape
}

function Add-ImageFit($slide, [string]$imagePath, [double]$left, [double]$top, [double]$maxWidth, [double]$maxHeight) {
  if (!(Test-Path $imagePath)) { return $null }
  $pic = $slide.Shapes.AddPicture($imagePath, $false, $true, $left, $top, -1, -1)
  $scale = [Math]::Min($maxWidth / $pic.Width, $maxHeight / $pic.Height)
  $pic.Width = $pic.Width * $scale
  $pic.Height = $pic.Height * $scale
  $pic.Left = $left + (($maxWidth - $pic.Width) / 2)
  $pic.Top = $top + (($maxHeight - $pic.Height) / 2)
  return $pic
}

function Clear-Text($slide) {
  for ($i = 1; $i -le $slide.Shapes.Count; $i++) {
    $shape = $slide.Shapes.Item($i)
    if ($shape.HasTextFrame -and $shape.TextFrame.HasText) {
      $shape.TextFrame.TextRange.Text = ""
    }
  }
}

$ppt = New-Object -ComObject PowerPoint.Application
$ppt.Visible = [Microsoft.Office.Core.MsoTriState]::msoTrue
$presentation = $ppt.Presentations.Open($template, $false, $false, $false)

try {
  while ($presentation.Slides.Count -lt 18) {
    $sourceIndex = (($presentation.Slides.Count - 1) % 6) + 2
    $presentation.Slides.Item($sourceIndex).Duplicate() | Out-Null
  }
  while ($presentation.Slides.Count -gt 18) {
    $presentation.Slides.Item($presentation.Slides.Count).Delete()
  }

  for ($i = 1; $i -le $presentation.Slides.Count; $i++) {
    Clear-Text $presentation.Slides.Item($i)
  }

  # 1. Title
  $s = $presentation.Slides.Item(1)
  Add-TextBox $s "SQL DATABASE" 245 258 950 72 54 $true $black | Out-Null
  Add-TextBox $s "LAB" 245 330 950 86 70 $true $orange | Out-Null
  Add-TextBox $s "Учебная веб-система для безопасной работы с SQL-запросами" 248 432 780 36 21 $false $muted | Out-Null
  Add-TextBox $s "Дипломный проект" 248 485 300 28 18 $true $orange | Out-Null

  # 2
  $s = $presentation.Slides.Item(2)
  Add-Title $s "Актуальность темы" "02"
  Add-Bullets $s @(
    "Базы данных используются почти в каждой информационной системе",
    "SQL важно изучать на практике, а не только по теории",
    "При прямом доступе к базе легко случайно повредить данные",
    "Нужна учебная среда с ограничением опасных SQL-команд"
  ) 108 170 720 340 24 | Out-Null
  Add-Card $s "Идея проекта" "Безопасная SQL-лаборатория, где пользователь тренируется выполнять запросы на чтение и сразу видит результат." 880 176 390 250

  # 3
  $s = $presentation.Slides.Item(3)
  Add-Title $s "Цель дипломного проекта" "03"
  Add-Bullets $s @(
    "Разработать учебное fullstack-приложение SQL Database Lab",
    "Дать пользователю удобный интерфейс для выполнения SQL-запросов",
    "Ограничить выполнение опасных команд на стороне backend",
    "Показать результат запросов в понятной табличной форме"
  ) 150 180 840 320 24 | Out-Null
  Add-Card $s "Главный результат" "Рабочая локальная SQL-лаборатория на React, Express и SQLite." 150 540 540 120

  # 4
  $s = $presentation.Slides.Item(4)
  Add-Title $s "Задачи дипломного проекта" "04"
  Add-Bullets $s @(
    "Создать frontend-интерфейс для работы с SQL",
    "Реализовать backend API для таблиц, схемы, запросов и CSV",
    "Подключить локальную SQLite-базу данных",
    "Добавить проверку безопасности SQL-запросов",
    "Реализовать импорт, экспорт CSV, историю и диагностику"
  ) 110 168 820 390 23 | Out-Null
  Add-Card $s "Проверка" "Ключевые части проекта покрыты тестами: API, SQL Safety, CSV, Redux и таблица результата." 960 176 330 270

  # 5
  $s = $presentation.Slides.Item(5)
  Add-Title $s "Объект и предмет исследования" "05"
  Add-Card $s "Объект" "Учебный процесс работы с базами данных и SQL-запросами." 150 190 500 180
  Add-Card $s "Предмет" "Методы организации безопасной локальной SQL-лаборатории с ограничением опасных команд." 710 190 500 180
  Add-Bullets $s @(
    "Пользователь работает через браузер",
    "Backend контролирует запросы до выполнения",
    "SQLite используется как тестовая локальная база"
  ) 170 440 980 150 24 | Out-Null

  # 6
  $s = $presentation.Slides.Item(6)
  Add-Title $s "Используемые технологии" "06"
  Add-Card $s "Frontend" "React 18`rRedux Toolkit`rMaterial UI`rMUI DataGrid" 120 180 360 280
  Add-Card $s "Backend" "Node.js`rExpress`rbetter-sqlite3`rCORS" 540 180 360 280
  Add-Card $s "Данные и тесты" "SQLite`rPapaParse CSV`rJest`rsupertest" 960 180 360 280
  Add-Bullets $s @("Все технологии реально используются в коде проекта", "Проект запускается локально командой npm run dev") 130 520 1020 110 22 | Out-Null

  # 7
  $s = $presentation.Slides.Item(7)
  Add-Title $s "Архитектура веб-приложения" "07"
  $labels = @("Пользователь", "Frontend", "Backend API", "SQL Safety", "SQLite", "Таблица результата")
  $x = 90
  foreach ($label in $labels) {
    Add-Panel $s $x 300 185 92 | Out-Null
    Add-TextBox $s $label ($x + 15) 328 155 32 18 $true $dark | Out-Null
    if ($x -lt 1090) {
      $arrow = $s.Shapes.AddShape(33, ($x + 190), 330, 45, 28)
      $arrow.Fill.ForeColor.RGB = $orange
      $arrow.Line.Visible = 0
    }
    $x += 220
  }
  Add-Bullets $s @(
    "Frontend не выполняет SQL напрямую",
    "Backend проверяет запрос и только потом обращается к базе",
    "Ответ возвращается в интерфейс и сохраняется в Redux"
  ) 145 485 1000 150 22 | Out-Null

  # 8
  $s = $presentation.Slides.Item(8)
  Add-Title $s "Структура проекта" "08"
  Add-Card $s "server/" "app.js — API-маршруты`rdatabase.js — SQLite и таблицы`rsqlSafety.js — проверка SQL" 110 170 530 230
  Add-Card $s "src/" "App.js — общий layout`rcomponents/ — UI-блоки`rstore/sqlSlice.js — Redux-логика" 700 170 530 230
  Add-Card $s "public/ и data/" "people_data.csv — учебные данные`rsql_database_lab.sqlite — локальная база" 110 450 530 160
  Add-Card $s "tests" "Проверяются API, SQL Safety, CSV-нормализация, Redux и ResultTable." 700 450 530 160

  # 9
  $s = $presentation.Slides.Item(9)
  Add-Title $s "База данных" "09"
  Add-Bullets $s @(
    "Используется локальная SQLite-база server/data/sql_database_lab.sqlite",
    "При запуске создаётся демонстрационная таблица people",
    "В таблице 24 учебные записи",
    "Основные поля: id, name, age, city, group_name, specialty, score"
  ) 110 166 740 260 23 | Out-Null
  Add-Panel $s 900 172 360 330 | Out-Null
  Add-TextBox $s "people" 930 198 250 30 22 $true $orange | Out-Null
  Add-TextBox $s "id INTEGER PRIMARY KEY`rname TEXT`rage INTEGER`rcity TEXT`rgroup_name TEXT`rspecialty TEXT`rscore INTEGER" 930 250 300 190 18 $false $dark "Consolas" | Out-Null

  # 10
  $s = $presentation.Slides.Item(10)
  Add-Title $s "Основной функционал системы" "10"
  Add-Card $s "SQL-запросы" "Ввод и выполнение SELECT / WITH через редактор." 95 165 380 170
  Add-Card $s "Результаты" "Вывод строк и колонок в MUI DataGrid." 530 165 380 170
  Add-Card $s "CSV" "Импорт новой таблицы и экспорт результата." 965 165 380 170
  Add-Card $s "История" "Сохранение выполненных запросов в интерфейсе." 315 410 380 170
  Add-Card $s "Диагностика" "Статус backend, ошибки, время выполнения." 750 410 380 170

  # 11
  $s = $presentation.Slides.Item(11)
  Add-Title $s "Интерфейс программы" "11"
  Add-Bullets $s @(
    "Рабочий экран объединяет таблицы, схему, SQL-редактор и результат",
    "Пользователь видит статус backend и историю запросов",
    "Интерфейс сделан минималистичным, без лишнего текста"
  ) 95 150 500 170 20 | Out-Null
  Add-ImageFit $s $mainScreenshot 620 138 690 500 | Out-Null
  Add-TextBox $s "Скриншот главного экрана приложения" 720 650 470 28 16 $false $muted | Out-Null

  # 12
  $s = $presentation.Slides.Item(12)
  Add-Title $s "Реализация безопасности" "12"
  Add-Bullets $s @(
    "Backend разрешает только запросы, начинающиеся с SELECT или WITH",
    "Опасные команды DROP, DELETE, UPDATE, INSERT, ALTER, CREATE блокируются",
    "Запрещено отправлять несколько SQL statements за один запрос",
    "После проверки backend убеждается, что SQLite statement возвращает строки"
  ) 100 160 680 330 21 | Out-Null
  Add-CodeBox $s "if (!/^(SELECT|WITH)\\b/i.test(trimmedSql)) {`r  return { ok: false, reason: 'Only SELECT and WITH' };`r}`r`rif (FORBIDDEN_KEYWORDS.test(normalizedSql)) {`r  return { ok: false, reason: 'Forbidden SQL command' };`r}" 830 170 450 275 | Out-Null

  # 13
  $s = $presentation.Slides.Item(13)
  Add-Title $s "Фрагменты кода" "13"
  Add-CodeBox $s "app.post('/api/query', (req, res) => {`r  const sql = String(req.body.sql ?? '');`r  const result = executeReadOnlyQuery(sql);`r  return res.json(result);`r});" 90 165 570 170 | Out-Null
  Add-TextBox $s "API-маршрут принимает SQL от frontend и передаёт его на безопасное выполнение." 90 350 570 70 18 $false $dark | Out-Null
  Add-CodeBox $s "export const runSqlQuery = createAsyncThunk(..., async (sql) => {`r  const payload = await executeQuery(sql);`r  return { rows: payload.rows, columns: payload.columns };`r});" 730 165 570 170 | Out-Null
  Add-TextBox $s "Redux thunk отправляет запрос на backend и обновляет данные интерфейса." 730 350 570 70 18 $false $dark | Out-Null

  # 14
  $s = $presentation.Slides.Item(14)
  Add-Title $s "Тестирование проекта" "14"
  Add-Bullets $s @(
    "src/server/app.test.js — health API и выполнение SELECT",
    "src/server/sqlSafety.test.js — разрешение SELECT/WITH и блокировка DROP/DELETE",
    "src/lib/csv.test.js — нормализация CSV и имён таблиц",
    "src/store/sqlSlice.test.js — Redux-состояние",
    "src/components/ResultTable.test.jsx — передача строк в таблицу"
  ) 110 160 760 330 21 | Out-Null
  Add-Card $s "Проверка сборки" "Команда npm run build выполняется успешно. Это подтверждает, что frontend собирается без ошибок." 925 180 340 230

  # 15
  $s = $presentation.Slides.Item(15)
  Add-Title $s "Экономическая часть" "15"
  Add-Bullets $s @(
    "Проект разработан на бесплатных и открытых инструментах",
    "Основные затраты — время на анализ, разработку, тестирование и оформление",
    "React, Express, SQLite, Jest и PapaParse не требуют платных лицензий",
    "Локальный запуск снижает расходы на серверную инфраструктуру"
  ) 110 165 720 310 22 | Out-Null
  Add-Card $s "Итог" "Для учебного проекта основные ресурсы — компьютер разработчика, время разработки и подготовка документации." 890 185 360 230

  # 16
  $s = $presentation.Slides.Item(16)
  Add-Title $s "Результат работы" "16"
  Add-Bullets $s @(
    "Создано рабочее fullstack-приложение SQL Database Lab",
    "Реализованы frontend, backend API и локальная SQLite-база",
    "Добавлены безопасные SQL-запросы, CSV, история и диагностика",
    "Подготовлены справочные материалы и PDF для защиты"
  ) 115 165 850 310 24 | Out-Null
  Add-Card $s "Финальный продукт" "Готовая учебная лаборатория, которую можно запустить локально и показать комиссии." 985 175 300 260

  # 17
  $s = $presentation.Slides.Item(17)
  Add-Title $s "Заключение" "17"
  Add-Bullets $s @(
    "Цель дипломного проекта достигнута",
    "Приложение демонстрирует полный цикл работы с SQL через web-интерфейс",
    "Безопасность реализована через ограничение опасных SQL-команд",
    "Проект можно развивать: добавить авторизацию, роли, задания и оценивание"
  ) 130 175 900 320 24 | Out-Null
  Add-Card $s "Главная мысль" "SQL Database Lab показывает, как организовать безопасную учебную работу с базой данных." 130 555 760 100

  # 18
  $s = $presentation.Slides.Item(18)
  Add-TextBox $s "Спасибо за внимание" 260 310 920 80 56 $true $black | Out-Null
  Add-TextBox $s "Готов ответить на вопросы комиссии" 395 405 650 38 24 $false $muted | Out-Null
  Add-TextBox $s "SQL Database Lab" 520 470 400 36 24 $true $orange | Out-Null

  $presentation.SaveAs($output)
}
finally {
  $presentation.Close()
  $ppt.Quit()
}

Write-Output $output
