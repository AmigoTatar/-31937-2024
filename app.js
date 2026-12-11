const providerSelect = document.getElementById('providerSelect');
const apiKeyInput = document.getElementById('apiKey');
const modelSelect = document.getElementById('modelSelect');
const saveKeyBtn = document.getElementById('saveKeyBtn');
const photoInput = document.getElementById('photoInput');
const tableBody = document.getElementById('tableBody');
const statusBar = document.getElementById('statusBar');

providerSelect.value = localStorage.getItem('defect_provider') || 'openrouter';
apiKeyInput.value = localStorage.getItem('defect_api_key') || '';
modelSelect.value = localStorage.getItem('defect_model') || 'openrouter/free';

saveKeyBtn.addEventListener('click', () => {
  const chosenModel = modelSelect.value.trim() || 'openrouter/free';
  modelSelect.value = chosenModel;
  localStorage.setItem('defect_provider', providerSelect.value);
  localStorage.setItem('defect_api_key', apiKeyInput.value.trim());
  localStorage.setItem('defect_model', chosenModel);
  showStatus(`Настройки сохранены (модель: ${chosenModel}).`);
});

document.getElementById('addGroupBtn').addEventListener('click', () => {
  const tr = document.createElement('tr');
  tr.className = 'group-row';
  tr.innerHTML = `
    <td colspan="7" contenteditable="true">Новый участок / конструкция</td>
    <td class="no-print"><button class="btn-del" onclick="deleteRow(this)">✕</button></td>
  `;
  tableBody.appendChild(tr);
});

document.getElementById('addEmptyRowBtn').addEventListener('click', () => {
  appendDefectRow({
    imageBase64: null,
    description: 'Описание дефекта...',
    category: 'Работоспособная',
    causes: 'Воздействие окружающей среды.',
    recommendations: 'Выполнить ремонтные мероприятия.'
  });
});
const cropModal = document.getElementById('cropModal');
const cropModalTitle = document.getElementById('cropModalTitle');
const cropCanvas = document.getElementById('cropCanvas');
const cropCtx = cropCanvas.getContext('2d');
const aiHintInput = document.getElementById('aiHintInput');

let currentCropImage = null;
let cropRect = null;
let isSelectingCrop = false;
let cropStart = { x: 0, y: 0 };
let resolveCropPromise = null;

photoInput.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files);
  if (!files.length) return;

  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) {
    alert('Сначала вставьте и сохраните API Key!');
    photoInput.value = '';
    return;
  }

  let successCount = 0;

  for (let i = 0; i < files.length; i++) {
    const cropResult = await openCropModal(files[i], i + 1, files.length);
    if (!cropResult) {
      showStatus(`Фото ${i + 1} пропущено.`);
      continue;
    }

    showStatus(`Анализ фото ${i + 1} из ${files.length} через ИИ...`);
    try {
      const chosenModel = modelSelect.value.trim() || 'openrouter/free';
      const aiResult = await analyzeDefect(
        cropResult.dataUrl,
        cropResult.hint,
        providerSelect.value,
        apiKey,
        chosenModel
      );

      appendDefectRow({
        imageBase64: cropResult.dataUrl,
        description: aiResult.description,
        category: aiResult.category,
        causes: aiResult.causes,
        recommendations: aiResult.recommendations
      });
      successCount++;
    } catch (err) {
      console.error(err);
      showStatus(`Ошибка на фото ${i + 1}: ${err.message}`, true);
      photoInput.value = '';
      return;
    }
  }

  showStatus(`Готово! Добавлено дефектов: ${successCount} из ${files.length}`);
  photoInput.value = '';
});
function openCropModal(file, index, total) {
  return new Promise((resolve) => {
    resolveCropPromise = resolve;
    cropModalTitle.textContent = `Обрезка и обезличивание фото (${index} из ${total})`;
    aiHintInput.value = '';
    cropRect = null;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        currentCropImage = img;
        const maxDim = 1024;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        cropCanvas.width = w;
        cropCanvas.height = h;
        renderCropCanvas();
        cropModal.classList.remove('hidden');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function renderCropCanvas() {
  if (!currentCropImage) return;
  cropCtx.clearRect(0, 0, cropCanvas.width, cropCanvas.height);
  cropCtx.drawImage(currentCropImage, 0, 0, cropCanvas.width, cropCanvas.height);

  if (cropRect && Math.abs(cropRect.w) > 10 && Math.abs(cropRect.h) > 10) {
    cropCtx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    cropCtx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);

    const rx = cropRect.w < 0 ? cropRect.x + cropRect.w : cropRect.x;
    const ry = cropRect.h < 0 ? cropRect.y + cropRect.h : cropRect.y;
    const rw = Math.abs(cropRect.w);
    const rh = Math.abs(cropRect.h);

    cropCtx.drawImage(
      currentCropImage,
      (rx / cropCanvas.width) * currentCropImage.width,
      (ry / cropCanvas.height) * currentCropImage.height,
      (rw / cropCanvas.width) * currentCropImage.width,
      (rh / cropCanvas.height) * currentCropImage.height,
      rx, ry, rw, rh
    );

    cropCtx.strokeStyle = '#38bdf8';
    cropCtx.lineWidth = 2;
    cropCtx.strokeRect(rx, ry, rw, rh);
  }
}

function getCanvasCoords(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * canvas.width,
    y: ((clientY - rect.top) / rect.height) * canvas.height
  };
}

cropCanvas.addEventListener('pointerdown', (e) => {
  isSelectingCrop = true;
  cropStart = getCanvasCoords(cropCanvas, e.clientX, e.clientY);
  cropRect = { x: cropStart.x, y: cropStart.y, w: 0, h: 0 };
});

cropCanvas.addEventListener('pointermove', (e) => {
  if (!isSelectingCrop) return;
  const pos = getCanvasCoords(cropCanvas, e.clientX, e.clientY);
  cropRect.w = pos.x - cropStart.x;
  cropRect.h = pos.y - cropStart.y;
  renderCropCanvas();
});

cropCanvas.addEventListener('pointerup', () => {
  isSelectingCrop = false;
});

document.getElementById('resetCropBtn').addEventListener('click', () => {
  cropRect = null;
  renderCropCanvas();
});

document.getElementById('skipPhotoBtn').addEventListener('click', () => {
  cropModal.classList.add('hidden');
  if (resolveCropPromise) resolveCropPromise(null);
});

document.getElementById('closeCropBtn').addEventListener('click', () => {
  cropModal.classList.add('hidden');
  if (resolveCropPromise) resolveCropPromise(null);
});

document.getElementById('confirmCropBtn').addEventListener('click', () => {
  const outCanvas = document.createElement('canvas');
  const outCtx = outCanvas.getContext('2d');

  if (cropRect && Math.abs(cropRect.w) > 15 && Math.abs(cropRect.h) > 15) {
    const rx = cropRect.w < 0 ? cropRect.x + cropRect.w : cropRect.x;
    const ry = cropRect.h < 0 ? cropRect.y + cropRect.h : cropRect.y;
    const rw = Math.abs(cropRect.w);
    const rh = Math.abs(cropRect.h);

    outCanvas.width = Math.round(rw);
    outCanvas.height = Math.round(rh);
    outCtx.drawImage(
      currentCropImage,
      (rx / cropCanvas.width) * currentCropImage.width,
      (ry / cropCanvas.height) * currentCropImage.height,
      (rw / cropCanvas.width) * currentCropImage.width,
      (rh / cropCanvas.height) * currentCropImage.height,
      0, 0, outCanvas.width, outCanvas.height
    );
  } else {
    outCanvas.width = cropCanvas.width;
    outCanvas.height = cropCanvas.height;
    outCtx.drawImage(currentCropImage, 0, 0, outCanvas.width, outCanvas.height);
  }

  const finalDataUrl = outCanvas.toDataURL('image/jpeg', 0.85);
  const hint = aiHintInput.value.trim();
  cropModal.classList.add('hidden');

  if (resolveCropPromise) {
    resolveCropPromise({ dataUrl: finalDataUrl, hint });
  }
});
const drawModal = document.getElementById('drawModal');
const drawCanvas = document.getElementById('drawCanvas');
const drawCtx = drawCanvas.getContext('2d');
const drawColorSelect = document.getElementById('drawColor');

let activeDrawCell = null;
let currentTool = 'pen';
let isDrawing = false;
let drawStart = { x: 0, y: 0 };
let canvasSnapshot = null;

document.querySelectorAll('.tool-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentTool = btn.dataset.tool;
  });
});

document.getElementById('clearDrawBtn').addEventListener('click', () => {
  clearDrawCanvas();
});

document.getElementById('closeDrawBtn').addEventListener('click', () => {
  drawModal.classList.add('hidden');
});

function clearDrawCanvas() {
  drawCtx.fillStyle = '#ffffff';
  drawCtx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
}

function openDrawModal(btn) {
  activeDrawCell = btn.closest('td');
  clearDrawCanvas();

  const existingImg = activeDrawCell.querySelector('img');
  if (existingImg) {
    const img = new Image();
    img.onload = () => {
      drawCtx.drawImage(img, 0, 0, drawCanvas.width, drawCanvas.height);
    };
    img.src = existingImg.src;
  }

  drawModal.classList.remove('hidden');
}

drawCanvas.addEventListener('pointerdown', (e) => {
  isDrawing = true;
  drawStart = getCanvasCoords(drawCanvas, e.clientX, e.clientY);
  canvasSnapshot = drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height);

  drawCtx.strokeStyle = drawColorSelect.value;
  drawCtx.fillStyle = drawColorSelect.value;
  drawCtx.lineWidth = 2.5;
  drawCtx.lineCap = 'round';

  if (currentTool === 'pen') {
    drawCtx.beginPath();
    drawCtx.moveTo(drawStart.x, drawStart.y);
  }
});

drawCanvas.addEventListener('pointermove', (e) => {
  if (!isDrawing) return;
  const pos = getCanvasCoords(drawCanvas, e.clientX, e.clientY);

  if (currentTool === 'pen') {
    drawCtx.lineTo(pos.x, pos.y);
    drawCtx.stroke();
    return;
  }

  drawCtx.putImageData(canvasSnapshot, 0, 0);

  if (currentTool === 'line') {
    drawCtx.beginPath();
    drawCtx.moveTo(drawStart.x, drawStart.y);
    drawCtx.lineTo(pos.x, pos.y);
    drawCtx.stroke();
  } else if (currentTool === 'rect') {
    drawCtx.strokeRect(drawStart.x, drawStart.y, pos.x - drawStart.x, pos.y - drawStart.y);
  } else if (currentTool === 'arrow') {
    drawArrow(drawCtx, drawStart.x, drawStart.y, pos.x, pos.y);
  }
});

drawCanvas.addEventListener('pointerup', () => {
  isDrawing = false;
});

function drawArrow(ctx, fromX, fromY, toX, toY) {
  const headlen = 12;
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - headlen * Math.cos(angle - Math.PI / 6), toY - headlen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(toX - headlen * Math.cos(angle + Math.PI / 6), toY - headlen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
}

document.getElementById('saveDrawBtn').addEventListener('click', () => {
  if (!activeDrawCell) return;
  const dataUrl = drawCanvas.toDataURL('image/png');
  activeDrawCell.innerHTML = `<img src="${dataUrl}" class="defect-photo" alt="Схема дефекта"><button type="button" class="btn-draw-cell no-print" onclick="openDrawModal(this)">✏️ Изменить схему</button>`;
  drawModal.classList.add('hidden');
});
async function analyzeDefect(dataUrl, userHint, provider, apiKey, model) {
  const hintInstruction = userHint
    ? `\nВАЖНОЕ УТОЧНЕНИЕ ОТ ИНЖЕНЕРА ПО ЭТОМУ КАДРУ: "${userHint}". Обязательно опиши этот дефект как основной!`
    : '';

  const systemPrompt = `Ты — опытный инженер по обследованию зданий и сооружений (ЗиС) в РФ.
Проанализируй фото строительной конструкции и заполни данные для ведомости дефектов по ГОСТ 31937-2024.
В первую очередь обращай внимание на конструктивные и геометрические нарушения: смещение элементов с опор, перекосы, прогибы, местные погнутости, трещины, выпадение кирпичной кладки, ослабление болтовых/сварных соединений, и только затем — на коррозию и повреждение покрытий.
Пиши строгим техническим языком, короткими ёмкими фразами без воды.${hintInstruction}

Примеры формулировок (разные типы дефектов):
1. Геометрия/узлы: "Смещение опорной части балки относительно проектного положения. Неплотное прилегание элементов в зоне сопряжения узла."
2. Бетон/кладка: "Разрушение кирпичной кладки основания, выпадение отдельных кирпичей с образованием пустоты под опорной частью."
3. Металл/АКЗ: "Разрушение антикоррозийного покрытия и поверхностная коррозия элементов конструкции."

Поле category строго одно из: "Нормативное", "Работоспособная", "Ограниченно-работоспособная", "Аварийная".

Верни ответ СТРОГО в формате чистого JSON без markdown-обёртки:
{
  "description": "...",
  "category": "...",
  "causes": "...",
  "recommendations": "..."
}`;

  let rawText = '';

  if (provider === 'openrouter') {
    const endpoint = 'https://openrouter.ai' + '/api/v1/chat/completions';
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'X-Title': 'Defect List Generator'
      },
      body: JSON.stringify({
        model: model,
        temperature: 0.2,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: systemPrompt },
              { type: 'image_url', image_url: { url: dataUrl } }
            ]
          }
        ]
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenRouter ${response.status}: ${errText}`);
    }

    const data = await response.json();
    rawText = data.choices[0].message.content;
  } else {
    const base64Image = dataUrl.split(',')[1];
    const endpoint = 'https://googleapis.com' + `/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: systemPrompt },
            { inline_data: { mime_type: 'image/jpeg', data: base64Image } }
          ]
        }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json"
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini ${response.status}: ${errText}`);
    }

    const data = await response.json();
    rawText = data.candidates[0].content.parts[0].text;
  }

  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Модель вернула не JSON: ' + rawText.slice(0, 120));
  }
  return JSON.parse(jsonMatch[0]);
}

function appendDefectRow({ imageBase64, description, category, causes, recommendations }) {
  const tr = document.createElement('tr');
  tr.className = 'defect-row';

  const imgHtml = imageBase64
    ? `<img src="${imageBase64}" class="defect-photo" alt="Дефект"><button type="button" class="btn-draw-cell no-print" onclick="openDrawModal(this)">✏️ Поверх фото</button>`
    : `<span style="color:#6b7280;font-size:12px;display:block;">[Нет фото]</span><button type="button" class="btn-draw-cell no-print" onclick="openDrawModal(this)">🎨 Нарисовать схему</button>`;

  const categories = ['Нормативное', 'Работоспособная', 'Ограниченно-работоспособная', 'Аварийная'];
  const optionsHtml = categories.map(cat =>
    `<option value="${cat}" ${cat === category ? 'selected' : ''}>${cat}</option>`
  ).join('');

  tr.innerHTML = `
    <td class="col-num row-index"></td>
    <td contenteditable="true">Укажите ось / элемент</td>
    <td class="col-img">${imgHtml}</td>
    <td contenteditable="true">${description}</td>
    <td class="col-cat">
      <div class="vertical-cell">
        <select class="cat-select">${optionsHtml}</select>
      </div>
    </td>
    <td contenteditable="true">${causes}</td>
    <td contenteditable="true">${recommendations}</td>
    <td class="no-print" style="text-align:center;">
      <button class="btn-del" onclick="deleteRow(this)">✕</button>
    </td>
  `;

  tableBody.appendChild(tr);
  renumberRows();
}

function deleteRow(btn) {
  btn.closest('tr').remove();
  renumberRows();
}

function renumberRows() {
  const rows = tableBody.querySelectorAll('.defect-row');
  rows.forEach((row, idx) => {
    row.querySelector('.row-index').textContent = `${idx + 1}.`;
  });
}

function showStatus(msg, isError = false) {
  statusBar.textContent = msg;
  statusBar.style.background = isError ? '#fef2f2' : '#eff6ff';
  statusBar.style.borderLeftColor = isError ? '#dc2626' : '#2563eb';
  statusBar.style.color = isError ? '#991b1b' : '#1e40af';
  statusBar.classList.remove('hidden');
}

// ==========================================
// МОДУЛЬ 4: АВТОСОХРАНЕНИЕ В INDEXEDDB И JSON
// ==========================================
const DB_NAME = 'DefectReportDB';
const STORE_NAME = 'drafts';
let saveTimeout = null;

function openDefectDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = (e) => {
      e.target.result.createObjectStore(STORE_NAME);
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

function serializeTableData() {
  const items = [];
  const rows = tableBody.querySelectorAll('tr');
  rows.forEach((tr) => {
    if (tr.classList.contains('group-row')) {
      items.push({
        type: 'group',
        title: tr.cells[0].innerText.trim()
      });
    } else if (tr.classList.contains('defect-row')) {
      const img = tr.querySelector('img.defect-photo');
      items.push({
        type: 'defect',
        location: tr.cells[1].innerText.trim(),
        imageBase64: img ? img.src : null,
        description: tr.cells[3].innerText.trim(),
        category: tr.querySelector('.cat-select').value,
        causes: tr.cells[5].innerText.trim(),
        recommendations: tr.cells[6].innerText.trim()
      });
    }
  });
  return items;
}

function triggerAutoSave() {
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
    try {
      const db = await openDefectDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(serializeTableData(), 'current_draft');
    } catch (err) {
      console.error('Ошибка автосохранения:', err);
    }
  }, 500);
}

async function restoreFromDB() {
  try {
    const db = await openDefectDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get('current_draft');
    req.onsuccess = () => {
      const items = req.result;
      if (items && items.length > 0) {
        renderTableFromData(items);
        showStatus(`Восстановлен последний черновик (${items.length} элементов).`);
      }
    };
  } catch (err) {
    console.error('Ошибка восстановления:', err);
  }
}

function renderTableFromData(items) {
  tableBody.innerHTML = '';
  items.forEach((item) => {
    if (item.type === 'group') {
      const tr = document.createElement('tr');
      tr.className = 'group-row';
      tr.innerHTML = `
        <td colspan="7" contenteditable="true">${item.title}</td>
        <td class="no-print"><button class="btn-del" onclick="deleteRow(this)">✕</button></td>
      `;
      tableBody.appendChild(tr);
    } else if (item.type === 'defect') {
      appendDefectRow({
        imageBase64: item.imageBase64,
        description: item.description,
        category: item.category,
        causes: item.causes,
        recommendations: item.recommendations,
        location: item.location
      });
    }
  });
}

// Отслеживаем любые правки текста и выбор категории в таблице
tableBody.addEventListener('input', triggerAutoSave);
tableBody.addEventListener('change', triggerAutoSave);

// Наблюдатель за добавлением/удалением строк
const tableObserver = new MutationObserver(triggerAutoSave);
tableObserver.observe(tableBody, { childList: true });

// Экспорт резервного черновика в .json
document.getElementById('exportJsonBtn').addEventListener('click', () => {
  const data = serializeTableData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `vedomost_draft_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
});

// Импорт черновика из .json
document.getElementById('importJsonInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const items = JSON.parse(ev.target.result);
      renderTableFromData(items);
      triggerAutoSave();
      showStatus('Черновик успешно загружен из файла.');
    } catch (err) {
      alert('Ошибка чтения JSON-файла.');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

// Очистка всей таблицы
document.getElementById('clearTableBtn').addEventListener('click', () => {
  if (!confirm('Точно очистить всю таблицу? Несохранённые данные будут удалены.')) return;
  tableBody.innerHTML = `
    <tr class="group-row">
      <td colspan="7" contenteditable="true">Наименование участка / конструкции</td>
      <td class="no-print"><button class="btn-del" onclick="deleteRow(this)">✕</button></td>
    </tr>
  `;
  triggerAutoSave();
  showStatus('Таблица очищена.');
});

// Запускаем восстановление при открытии страницы
window.addEventListener('DOMContentLoaded', restoreFromDB);
// ==========================================
// МОДУЛЬ 5: ЭКСПОРТ В WORD (.DOCX)
// ==========================================
function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(',')[1];
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getImageDimensions(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.width, height: img.height });
    img.onerror = () => resolve({ width: 200, height: 150 });
    img.src = dataUrl;
  });
}
document.getElementById('exportDocxBtn').addEventListener('click', async () => {
  if (typeof window.docx === 'undefined') {
    alert('Библиотека docx ещё не загрузилась. Проверьте подключение к интернету и обновите страницу.');
    return;
  }

  showStatus('Формирование документа Word (.docx)...');

  try {
    const {
      Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
      WidthType, AlignmentType, VerticalAlign, TextDirection, ImageRun, BorderStyle, PageOrientation
    } = window.docx;

    const borders = {
      top: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
      left: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
      right: { style: BorderStyle.SINGLE, size: 6, color: '000000' }
    };

    const cellMargins = { top: 80, bottom: 80, left: 100, right: 100 };

    const makeText = (text, bold = false, size = 22) => new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 0, line: 240 },
      children: [new TextRun({ text: text || '', font: 'Times New Roman', size, bold })]
    });

    const makeCenterText = (text, bold = false, size = 22) => new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 0, line: 240 },
      children: [new TextRun({ text: text || '', font: 'Times New Roman', size, bold })]
    });

    // Шапка таблицы (7 столбцов по твоему образцу, ширина в DXA для альбомного А4 ~15800 dxa)
    const colWidths = new Array(600, 1800, 3200, 3600, 650, 2750, 3200);


    const headerRow = new TableRow({
      tableHeader: true,
      children: [
        new TableCell({ width: { size: colWidths[0], type: WidthType.DXA }, borders, margins: cellMargins, verticalAlign: VerticalAlign.CENTER, children: [makeCenterText('№\nп/п', true, 20)] }),
        new TableCell({ width: { size: colWidths[1], type: WidthType.DXA }, borders, margins: cellMargins, verticalAlign: VerticalAlign.CENTER, children: [makeCenterText('Местоположение', true, 20)] }),
        new TableCell({ width: { size: colWidths[2], type: WidthType.DXA }, borders, margins: cellMargins, verticalAlign: VerticalAlign.CENTER, children: [makeCenterText('Схема дефекта', true, 20)] }),
        new TableCell({ width: { size: colWidths[3], type: WidthType.DXA }, borders, margins: cellMargins, verticalAlign: VerticalAlign.CENTER, children: [makeCenterText('Описание дефекта', true, 20)] }),
        new TableCell({
          width: { size: colWidths[4], type: WidthType.DXA },
          borders,
          margins: cellMargins,
          verticalAlign: VerticalAlign.CENTER,
          textDirection: TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT,
          children: [makeCenterText('Категория технического состояния', true, 20)]
        }),
        new TableCell({ width: { size: colWidths[5], type: WidthType.DXA }, borders, margins: cellMargins, verticalAlign: VerticalAlign.CENTER, children: [makeCenterText('Вероятные причины возникновения дефектов', true, 20)] }),
        new TableCell({ width: { size: colWidths[6], type: WidthType.DXA }, borders, margins: cellMargins, verticalAlign: VerticalAlign.CENTER, children: [makeCenterText('Рекомендации по устранению', true, 20)] })
      ]
    });

    const tableRows = [headerRow];
    const items = serializeTableData();
    let defectCounter = 1;

    for (const item of items) {
      if (item.type === 'group') {
        tableRows.push(new TableRow({
          children: [
            new TableCell({
              columnSpan: 7,
              borders,
              margins: cellMargins,
              shading: { fill: 'F2F2F2' },
              children: [makeCenterText(item.title, true, 22)]
            })
          ]
        }));
      } else if (item.type === 'defect') {
        let imgParagraph = makeCenterText('—', false, 20);

        if (item.imageBase64) {
          const dims = await getImageDimensions(item.imageBase64);
          const maxW = 195;
          const maxH = 145;
          const ratio = Math.min(maxW / dims.width, maxH / dims.height, 1);
          const finalW = Math.round(dims.width * ratio);
          const finalH = Math.round(dims.height * ratio);

          imgParagraph = new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new ImageRun({
                data: dataUrlToUint8Array(item.imageBase64),
                transformation: { width: finalW, height: finalH }
              })
            ]
          });
        }

        tableRows.push(new TableRow({
          cantSplit: true,
          children: [
            new TableCell({ width: { size: colWidths[0], type: WidthType.DXA }, borders, margins: cellMargins, verticalAlign: VerticalAlign.CENTER, children: [makeCenterText(`${defectCounter}.`, false, 20)] }),
            new TableCell({ width: { size: colWidths[1], type: WidthType.DXA }, borders, margins: cellMargins, verticalAlign: VerticalAlign.CENTER, children: [makeText(item.location, false, 20)] }),
            new TableCell({ width: { size: colWidths[2], type: WidthType.DXA }, borders, margins: cellMargins, verticalAlign: VerticalAlign.CENTER, children: [imgParagraph] }),
            new TableCell({ width: { size: colWidths[3], type: WidthType.DXA }, borders, margins: cellMargins, verticalAlign: VerticalAlign.CENTER, children: [makeText(item.description, false, 20)] }),
            new TableCell({
              width: { size: colWidths[4], type: WidthType.DXA },
              borders,
              margins: cellMargins,
              verticalAlign: VerticalAlign.CENTER,
              textDirection: TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT,
              children: [makeCenterText(item.category, false, 20)]
            }),
            new TableCell({ width: { size: colWidths[5], type: WidthType.DXA }, borders, margins: cellMargins, verticalAlign: VerticalAlign.CENTER, children: [makeText(item.causes, false, 20)] }),
            new TableCell({ width: { size: colWidths[6], type: WidthType.DXA }, borders, margins: cellMargins, verticalAlign: VerticalAlign.CENTER, children: [makeText(item.recommendations, false, 20)] })
          ]
        }));

        defectCounter++;
      }
    }

    const doc = new Document({
      sections: [{
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 720, bottom: 720, left: 850, right: 720 }
          }
        },
        children: [
          new Paragraph({
            spacing: { after: 160 },
            children: [
              new TextRun({
                text: 'ПРИЛОЖЕНИЕ В. ВЕДОМОСТЬ ДЕФЕКТОВ И ПОВРЕЖДЕНИЙ',
                font: 'Times New Roman',
                size: 24,
                bold: true
              })
            ]
          }),
          new Table({
            width: { size: 15800, type: WidthType.DXA },
            rows: tableRows
          })
        ]
      }]
    });

    const blob = await Packer.toBlob(doc);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Приложение_В_Ведомость_дефектов_${new Date().toISOString().slice(0, 10)}.docx`;
    a.click();

    showStatus('Файл Word (.docx) успешно сформирован и скачан!');
  } catch (err) {
    console.error(err);
    showStatus(`Ошибка при создании Word: ${err.message}`, true);
  }
});
