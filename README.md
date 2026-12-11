# Генератор ведомости дефектов зданий и сооружений (ЗиС) — ГОСТ 31937-2024

[🇬🇧 English version below / Английская версия ниже](#english-version)

Локальное веб-приложение (Zero-Backend) для автоматизации камеральной обработки материалов строительного обследования. Позволяет по фотографиям дефектов или нарисованным вручную схемам сформировать готовую ведомость дефектов и повреждений (Приложение В) и экспортировать её в формат Microsoft Word (`.docx`) в полном соответствии с требованиями оформления проектно-технической документации.

***

## Содержание

* [Зачем нужен этот инструмент](#зачем-нужен-этот-инструмент)
* [Ключевые возможности](#ключевые-возможности)
* [Информационная безопасность и защита данных](#информационная-безопасность-и-защита-данных)
* [Быстрый старт](#быстрый-старт)
* [Порядок работы](#порядок-работы)
* [Технологический стек и структура](#технологический-стек-и-структура)
* [English Version](#english-version)

***

## Зачем нужен этот инструмент

При обследовании зданий, сооружений и промышленных эстакад значительная часть времени инженера уходит на рутинный набор однотипных формулировок дефектов, причин их появления и рекомендаций по ремонту, а также на подгонку десятков фотографий в таблицы Word. Данный инструмент берёт черновую генерацию текста и вёрстку `.docx` на себя, оставляя за инженером контроль, уточнение привязок и итоговую проверку.

## Ключевые возможности

* **Мультипровайдерный ИИ-анализ (Vision API):**
  * Поддержка **OpenRouter** (работает без VPN, поддерживает автороутинг бесплатных мультимодальных моделей `openrouter/free` и платных VLM) и **Google Gemini API**.
  * Приоритет распознавания конструктивных и геометрических нарушений (смещение опорных частей, перекосы, прогибы, трещины в бетоне, разрушение и выпадение кирпичной кладки, ослабление узлов) перед поверхностной коррозией.
  * Возможность передать нейросети короткое текстовое уточнение перед отправкой кадра (например: *«смещение верхней опоры»*).
* **Стандартизация по ГОСТ 31937-2024:**
  * Формирование строгих инженерных формулировок для 7-колоночной таблицы («Приложение В»): № п/п, Местоположение, Схема дефекта, Описание дефекта, Категория технического состояния (*Нормативное*, *Работоспособная*, *Ограниченно-работоспособная*, *Аварийная*), Вероятные причины и Рекомендации по устранению.
  * Поддержка объединённых строк-заголовков для разделения ведомости по участкам, осям или отдельным конструкциям.
* **Встроенный кроппер (обрезка фото):**
  * Пакетная загрузка снимков с поочерёдной интерактивной обрезкой нужного фрагмента перед отправкой в API.
* **Мини-рисовалка схем и пометок:**
  * Встроенный графический редактор на базе HTML5 Canvas (карандаш, прямая линия, стрелка, прямоугольник, выбор цвета) для создания эскизов при отсутствии фотографии или нанесения акцентов поверх загруженного снимка.
* **Офлайн-автосохранение и резервирование:**
  * Автоматическое сохранение всех строк, правок и изображений в локальную базу браузера **IndexedDB** (данные не теряются при закрытии вкладки или перезагрузке страницы).
  * Экспорт и импорт черновиков в формате `.json` для переноса работы между рабочим ноутбуком и домашним ПК.
* **Генерация готового отчёта в Word (`.docx`):**
  * Сборка альбомного листа А4 со шрифтом `Times New Roman`, настроенной шириной столбцов, вертикальным направлением текста (снизу вверх) в графе категории состояния, запретом разрыва строк на стыке страниц и пропорциональной вставкой изображений.

## Информационная безопасность и защита данных

Приложение спроектировано с учётом требований конфиденциальности на промышленных и строительных объектах:

1. **Отсутствие собственного бэкенда:** Весь код выполняется исключительно локально в браузере пользователя; API-ключи хранятся только в вашем `localStorage`.
2. **Обезличивание кадров:** Встроенный кроппер позволяет вырезать исключительно фрагмент дефектного узла, отсекая общие панорамы цехов, генпланы, бирки оборудования и таблички с названиями предприятий.
3. **Очистка метаданных (EXIF / GPS):** Перекодирование и сжатие изображения до 1024 px через HTML5 `Canvas` перед отправкой полностью стирает координаты съёмки, модель устройства и прочие скрытые метаданные файла.
4. **Локальность привязок:** Оси здания, высотные отметки и наименования объектов вносятся только в таблицу в браузере и **никогда не отправляются** в API нейросетей.

## Быстрый старт

1. Клонируйте репозиторий или скачайте файлы проекта на ПК (установка Node.js или сборщиков не требуется):
   ```bash
   git clone <URL_РЕПОЗИТОРИЯ>
   ```
2. Откройте файл `index.html` двойным кликом в любом современном браузере (Chrome, Edge, Firefox, Яндекс Браузер).
3. Получите API-ключ на [OpenRouter](https://openrouter.ai) (рекомендуется для работы без VPN; можно создать отдельный ключ с нулевым кредитным лимитом для бесплатных моделей) или в [Google AI Studio](https://google.com).
4. Вставьте ключ в верхнюю панель интерфейса, выберите модель (по умолчанию `openrouter/free`) и нажмите **«Сохранить настройки»**.

## Порядок работы

1. **Загрузка и кадрирование:** Нажмите **«Загрузить фото (с обрезкой)»** и выберите один или несколько снимков. В открывшемся окне выделите мышкой только сам дефект, при необходимости впишите короткую подсказку для ИИ и нажмите **«Обрезать и отправить в ИИ»**.
2. **Редактирование и привязка:** После получения ответа нейросети кликните по нужной ячейке таблицы, чтобы вписать оси/отметки, скорректировать текст или изменить категорию технического состояния.
3. **Работа без фото:** Для дефектов без фотографии нажмите **«+ Пустая строка»**, затем кнопку **«Нарисовать схему»** в столбце «Схема дефекта» и набросайте эскиз узла.
4. **Экспорт:** Нажмите **«Скачать Word (.docx)»**, чтобы получить готовый файл для вставки в технический отчёт.

## Технологический стек и структура

* **Frontend:** Vanilla JavaScript (ES6+), HTML5 Canvas API, CSS3.
* **Хранение данных:** `IndexedDB` (автосохранение ведомости с изображениями), `localStorage` (настройки API).
* **Экспорт документов:** Библиотека [docx.js](https://github.com) (генерация `.docx` на стороне клиента).

```text
├── index.html   # Структура интерфейса, таблица ведомости, модальные окна кроппера и рисовалки
├── style.css    # Стилизация интерфейса и печатной формы по ГОСТ
├── app.js       # Логика Canvas, интеграция с OpenRouter / Gemini API, IndexedDB и экспорт в Word
├── .gitignore   # Исключение локальных ключей, черновиков и рабочих фото из репозитория
└── README.md    # Документация проекта
```

***

***

<a id="english-version"></a>

# Building Defect Schedule Generator (GOST 31937-2024)

A zero-backend local web application designed to automate structural inspection reporting. It processes photos of structural defects or hand-drawn sketches using Vision-Language Models (VLMs) and generates a formatted Defect and Damage Schedule (Appendix V) ready for export to Microsoft Word (`.docx`).

## Key Features

* **Multi-Provider Vision AI Analysis:**
  * Supports **OpenRouter** (works without VPN, supports free multimodal model routing via `openrouter/free` as well as paid VLMs) and **Google Gemini API**.
  * Engineered prompt prioritizes structural and geometric anomalies (bearing displacement, misalignment, deflection, concrete cracks, masonry deterioration, loose connections) over surface corrosion.
  * Optional engineer hint field per frame to guide the AI toward a specific defect.
* **GOST 31937-2024 Compliance:**
  * Generates concise, formal engineering descriptions across 7 standard columns: Item No., Location/Axes, Defect Sketch/Photo, Defect Description, Technical Condition Category (*Normal*, *Operational*, *Limited Operational*, *Emergency*), Probable Causes, and Remediation Recommendations.
  * Supports full-width merged group headers to organize defects by building sections or structural elements.
* **Built-in Image Cropper & Anonymizer:**
  * Interactive batch cropping before uploading to the API so only the isolated structural joint or defect is transmitted.
* **Built-in Sketch Pad:**
  * HTML5 Canvas drawing tool (freehand pen, straight lines, arrows, rectangles, color picker) for creating defect diagrams when no photo is available or annotating existing photos.
* **Offline Auto-Save & Backup:**
  * Automatically persists the entire table and embedded images in the browser's **IndexedDB**.
  * Supports `.json` draft export and import to transfer reports between machines.
* **Client-Side Word (`.docx`) Export:**
  * Generates a landscape A4 Word document formatted with `Times New Roman`, custom column widths, vertical text direction in the condition category column, `cantSplit` table rows, and proportional image scaling.

## Data Privacy & Security

Designed with industrial facility confidentiality in mind:

1. **Zero Backend:** Everything runs locally in your browser; API keys remain strictly in your `localStorage`.
2. **Visual Anonymization:** The built-in cropper strips away wide facility views, equipment tags, and site identifiers before any data leaves your machine.
3. **EXIF & GPS Stripping:** Re-encoding and resizing images via HTML5 `Canvas` (max 1024 px) removes all GPS coordinates and camera metadata.
4. **Local-Only Location Data:** Building axes, elevations, and site names stay inside your browser and are **never sent** to external AI APIs.

## Quick Start

1. Clone the repository or download the files (no build step or Node.js required):
   ```bash
   git clone <REPOSITORY_URL>
   ```
2. Open `index.html` in any modern web browser.
3. Obtain an API key from [OpenRouter](https://openrouter.ai) or [Google AI Studio](https://google.com).
4. Enter 1. **Upload & Crop:** Click **Upload Photos**, select one or multiple images, crop the specific defect area, optionally add a short hint, and send to AI.
2. **Review & Edit:** Click any cell directly in the table to enter structural axes/elevations, refine AI-generated descriptions, or adjust the technical condition category.
3. **Sketch Mode:** Add an empty row and click **Draw Sketch** to create a diagram directly in the browser.
4. **Export:** Click **Download Word (.docx)** to generate the final document.

**Tech Stack & Project Structure**

* **Frontend:** Vanilla JavaScript (ES6+), HTML5 Canvas API, CSS3.
* **Storage:** `IndexedDB` (auto-saving drafts with images), `localStorage` (API configuration).
* **Document Generation:** **[docx.js](https://github.com/dolanmiu/docx)** (client-side `.docx` builder).

`text ├── index.html # UI layout, schedule table, cropper and sketch modals ├── style.css # UI and GOST print-table styling ├── app.js # Canvas processing, OpenRouter / Gemini API integration, IndexedDB, and .docx export ├── .gitignore # Excludes API keys, local drafts, and site photos from Git └── README.md # Bilingual documentation (RU / EN)`

```
```


your API key in the top settings bar, select a Vision model (e.g., `openrouter/free`), and click **Save Settings**.

## Workflow
