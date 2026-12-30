/**
 * StitchGrid Studio - Core Engine
 * High-performance canvas-based scanned cross-stitch chart to normalized pixel art converter.
 */

(function () {
  'use strict';

  // --- DOM Elements ---
  const fileInput = document.getElementById('fileInput');
  const dropzone = document.getElementById('dropzone');
  const emptyState = document.getElementById('emptyState');
  const btnEmptyBrowse = document.getElementById('btnEmptyBrowse');
  const btnEmptySample = document.getElementById('btnEmptySample');
  const btnLoadSample = document.getElementById('btnLoadSample');
  const imageInfoBar = document.getElementById('imageInfoBar');
  const imageNameBadge = document.getElementById('imageNameBadge');
  const imageDimBadge = document.getElementById('imageDimBadge');

  // Calibration Elements
  const btnStartCalibrate = document.getElementById('btnStartCalibrate');
  const btnStartCalibrateText = document.getElementById('btnStartCalibrateText');
  const btnResetCalibrate = document.getElementById('btnResetCalibrate');
  const calibStatusBadge = document.getElementById('calibStatusBadge');
  const calibrationBanner = document.getElementById('calibrationBanner');
  const calibrationPromptText = document.getElementById('calibrationPromptText');
  const inputCols = document.getElementById('inputCols');
  const inputRows = document.getElementById('inputRows');
  const cellWInput = document.getElementById('cellW');
  const cellHInput = document.getElementById('cellH');
  const offsetXInput = document.getElementById('offsetX');
  const offsetYInput = document.getElementById('offsetY');

  // Fine-Tuning Elements
  const btnShiftUp = document.getElementById('btnShiftUp');
  const btnShiftDown = document.getElementById('btnShiftDown');
  const btnShiftLeft = document.getElementById('btnShiftLeft');
  const btnShiftRight = document.getElementById('btnShiftRight');
  const btnZeroOffset = document.getElementById('btnZeroOffset');
  const btnScaleWMinus = document.getElementById('btnScaleWMinus');
  const btnScaleWPlus = document.getElementById('btnScaleWPlus');
  const btnScaleHMinus = document.getElementById('btnScaleHMinus');
  const btnScaleHPlus = document.getElementById('btnScaleHPlus');
  const stepSizeGroup = document.getElementById('stepSizeGroup');
  const chkMajorLines = document.getElementById('chkMajorLines');
  const colorDots = document.querySelectorAll('.color-dot');

  // Extraction & Clustering Elements
  const sampleRatioInput = document.getElementById('sampleRatio');
  const sampleRatioVal = document.getElementById('sampleRatioVal');
  const darkDiscardInput = document.getElementById('darkDiscardRatio');
  const darkDiscardVal = document.getElementById('darkDiscardVal');
  const colorToleranceInput = document.getElementById('colorTolerance');
  const colorToleranceVal = document.getElementById('colorToleranceVal');
  const btnProcessGrid = document.getElementById('btnProcessGrid');
  const progressContainer = document.getElementById('progressContainer');
  const progressBar = document.getElementById('progressBar');
  const progressText = document.getElementById('progressText');
  const staleNotice = document.getElementById('staleNotice');

  // Palette & Tools Elements
  const panelPalette = document.getElementById('panelPalette');
  const panelExport = document.getElementById('panelExport');
  const clusterCountBadge = document.getElementById('clusterCountBadge');
  const clusterList = document.getElementById('clusterList');
  const btnAutoBackground = document.getElementById('btnAutoBackground');
  const toolPointer = document.getElementById('toolPointer');
  const toolBrush = document.getElementById('toolBrush');
  const toolEraser = document.getElementById('toolEraser');

  // Export Elements
  const exportScaleSelect = document.getElementById('exportScale');
  const chkExportGrid = document.getElementById('chkExportGrid');
  const chkTransparentBg = document.getElementById('chkTransparentBg');
  const btnExportPng = document.getElementById('btnExportPng');
  const btnCopyClipboard = document.getElementById('btnCopyClipboard');
  const btnExportJson = document.getElementById('btnExportJson');

  // Viewport & HUD Elements
  const viewport = document.getElementById('viewport');
  const canvasWrapper = document.getElementById('canvasWrapper');
  const canvas = document.getElementById('mainCanvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const viewModeGroup = document.getElementById('viewModeGroup');
  const btnZoomOut = document.getElementById('btnZoomOut');
  const btnZoomIn = document.getElementById('btnZoomIn');
  const btnZoomFit = document.getElementById('btnZoomFit');
  const btnTogglePan = document.getElementById('btnTogglePan');
  const btnUndo = document.getElementById('btnUndo');
  const btnRedo = document.getElementById('btnRedo');
  const zoomLevelText = document.getElementById('zoomLevelText');
  const compareControl = document.getElementById('compareControl');
  const compareOpacity = document.getElementById('compareOpacity');
  const cellInspector = document.getElementById('cellInspector');
  const inspectorDot = document.getElementById('inspectorDot');
  const inspectorCoords = document.getElementById('inspectorCoords');
  const inspectorHex = document.getElementById('inspectorHex');

  // Loupe Elements
  const magnifierLoupe = document.getElementById('magnifierLoupe');
  const loupeCanvas = document.getElementById('loupeCanvas');
  const loupeCtx = loupeCanvas.getContext('2d');
  const loupeCoord = document.getElementById('loupeCoord');

  // Modal & Toast
  const shortcutsDialog = document.getElementById('shortcutsDialog');
  const btnHelp = document.getElementById('btnHelp');
  const btnCloseModal = document.getElementById('btnCloseModal');
  const toastContainer = document.getElementById('toastContainer');

  // --- Application State ---
  const MAX_CELLS_PER_SIDE = 1000;
  const MAX_HISTORY = 50;

  const state = {
    img: null,
    imageData: null, // ImageData used for colour sampling
    viewMode: 'grid', // 'grid' | 'pixelart' | 'compare'
    gridColor: 'rgba(255, 0, 85, 0.75)',
    tuningStep: 0.25,

    // Live grid geometry, in image pixels. The calibration pins are its two corners.
    geo: { cols: 70, rows: 60, cellW: 11.35, cellH: 11.35, offsetX: 67, offsetY: 88 },
    defaultGeo: null, // what "Reset" goes back to

    // Calibration
    calibStep: 0, // 0 = idle, 1 = wait for top-left, 2 = wait for bottom-right
    calibPoint: null, // first clicked point, while waiting for the second
    isCalibrated: false,
    draggingPin: null, // 1 | 2 | null

    // Transform (Zoom & Pan)
    zoom: 1.0,
    panX: 0,
    panY: 0,
    isPanningMode: false,
    isSpaceHeld: false,
    isDraggingPan: false,
    panStart: { x: 0, y: 0, panX: 0, panY: 0 },

    // Extraction result: { geo, cells[r][c] = { clusterId, erased }, clusters, byId }
    // It keeps the geometry it was sampled with, so moving the grid never distorts it.
    matrix: null,
    highlightClusterId: null,

    // Canvas tools
    activeTool: 'pointer', // 'pointer' | 'brush' | 'eraser'
    selectedClusterId: null,
    stroke: null, // { matrix, changes: Map(cell -> { before, after }), lastCell }
    undoStack: [],
    redoStack: []
  };

  let loadToken = 0; // bumped on every image load; stale async work checks it

  // --- Initialization ---
  function init() {
    setupEventListeners();
    setupDropzone();
    updateSliderLabels();
    updateUIInputsFromState();
    updateHistoryButtons();
  }

  // --- Dropzone & File Loading ---
  function setupDropzone() {
    // Handled on the window so a file dropped anywhere loads instead of
    // navigating the browser away from the app
    window.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
    window.addEventListener('dragleave', (e) => {
      if (!e.relatedTarget) dropzone.classList.remove('dragover');
    });
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    });

    fileInput.addEventListener('change', () => {
      const file = fileInput.files[0];
      if (file) handleFile(file);
      fileInput.value = ''; // so picking the same file again still fires "change"
    });

    btnEmptyBrowse.addEventListener('click', () => fileInput.click());
    btnEmptySample.addEventListener('click', loadSampleImage);
    btnLoadSample.addEventListener('click', loadSampleImage);

    // Clipboard paste support
    window.addEventListener('paste', (e) => {
      for (const item of e.clipboardData.items) {
        if (item.type.startsWith('image/')) {
          handleFile(item.getAsFile(), 'pasted_image.png');
          break;
        }
      }
    });
  }

  function handleFile(file, customName) {
    if (!file.type.startsWith('image/')) {
      showToast('Selected file is not an image.', 'warning');
      return;
    }
    loadImageSource(URL.createObjectURL(file), customName || file.name);
  }

  function loadSampleImage() {
    loadImageSource('sample_chart.jpg', 'Vintage_Floral_Sampler_Demo.jpg', true);
  }

  function loadImageSource(src, filename, isSample = false) {
    const token = ++loadToken;
    const newImg = new Image();
    const releaseSource = () => {
      if (src.startsWith('blob:')) URL.revokeObjectURL(src);
    };

    newImg.onload = () => {
      if (token !== loadToken) { releaseSource(); return; } // a newer image was picked

      const width = newImg.naturalWidth;
      const height = newImg.naturalHeight;
      let imageData;
      try {
        // Extract raw pixel data for fast analysis
        const offCanvas = document.createElement('canvas');
        offCanvas.width = width;
        offCanvas.height = height;
        const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
        offCtx.drawImage(newImg, 0, 0);
        imageData = offCtx.getImageData(0, 0, width, height);
      } catch (err) {
        releaseSource();
        showToast('This image is too large or cannot be read by the browser.', 'danger');
        return;
      }
      releaseSource();

      state.img = newImg;
      state.imageData = imageData;
      canvas.width = width;
      canvas.height = height;

      emptyState.style.display = 'none';
      imageInfoBar.style.display = 'flex';
      imageNameBadge.textContent = filename || 'chart.jpg';
      imageDimBadge.textContent = `${width} × ${height} px`;

      if (isSample) {
        // Measured from the printed grid lines of the demo chart
        state.geo = geoFromCorners({ x: 68, y: 106 }, { x: 835.5, y: 936.5 }, 64, 69);
      } else {
        // Sensible defaults based on image size
        const { cols, rows } = state.geo;
        state.geo = geoFromCorners(
          { x: Math.round(width * 0.05), y: Math.round(height * 0.05) },
          { x: Math.round(width * 0.95), y: Math.round(height * 0.95) },
          cols, rows
        );
      }
      state.defaultGeo = { ...state.geo };
      state.isCalibrated = isSample;

      // Nothing from the previous image may leak into this one
      state.calibStep = 0;
      state.calibPoint = null;
      state.draggingPin = null;
      state.stroke = null;
      clearHistory();
      setMatrix(null);

      updateCalibrationUI();
      updateUIInputsFromState();
      switchViewMode('grid');
      fitCanvasToViewport();
      showToast('Image loaded successfully!', 'success');
    };
    newImg.onerror = () => {
      releaseSource();
      if (token === loadToken) showToast('Failed to load image file.', 'danger');
    };
    newImg.src = src;
  }

  // --- Grid Geometry ---
  function geoFromCorners(p1, p2, cols, rows) {
    return {
      cols,
      rows,
      offsetX: p1.x,
      offsetY: p1.y,
      cellW: (p2.x - p1.x) / cols,
      cellH: (p2.y - p1.y) / rows
    };
  }

  function gridCorners(geo) {
    return [
      { x: geo.offsetX, y: geo.offsetY },
      { x: geo.offsetX + geo.cols * geo.cellW, y: geo.offsetY + geo.rows * geo.cellH }
    ];
  }

  function cellAt(geo, imgX, imgY) {
    const c = Math.floor((imgX - geo.offsetX) / geo.cellW);
    const r = Math.floor((imgY - geo.offsetY) / geo.cellH);
    return r >= 0 && r < geo.rows && c >= 0 && c < geo.cols ? { r, c } : null;
  }

  function changeGeo(changes) {
    Object.assign(state.geo, changes);
    updateMatrixStatus();
    render();
  }

  const geoInputs = [
    { input: inputCols, key: 'cols', parse: parseCount, digits: 0 },
    { input: inputRows, key: 'rows', parse: parseCount, digits: 0 },
    { input: cellWInput, key: 'cellW', parse: parseCellSize, digits: 2 },
    { input: cellHInput, key: 'cellH', parse: parseCellSize, digits: 2 },
    { input: offsetXInput, key: 'offsetX', parse: parseFloat, digits: 2 },
    { input: offsetYInput, key: 'offsetY', parse: parseFloat, digits: 2 }
  ];

  function parseCount(text) {
    const n = parseInt(text, 10);
    return n >= 1 ? Math.min(n, MAX_CELLS_PER_SIDE) : NaN;
  }

  function parseCellSize(text) {
    const n = parseFloat(text);
    return n >= 0.1 ? n : NaN;
  }

  // --- UI Sync Helpers ---
  function updateUIInputsFromState() {
    for (const { input, key, digits } of geoInputs) {
      input.value = state.geo[key].toFixed(digits);
    }
  }

  function updateSliderLabels() {
    sampleRatioVal.textContent = `Middle ${sampleRatioInput.value}%`;
    darkDiscardVal.textContent = `${darkDiscardInput.value}%`;
    colorToleranceVal.textContent = `≤ ${colorToleranceInput.value}`;
  }

  // --- 2-Point Calibration Engine ---
  function startCalibration() {
    if (!state.img) {
      showToast('Please load an image first.', 'warning');
      return;
    }
    state.calibStep = 1;
    state.calibPoint = null;
    switchViewMode('grid');
    updateCalibrationUI();
  }

  function cancelCalibration() {
    state.calibStep = 0;
    state.calibPoint = null;
    updateCalibrationUI();
    render();
  }

  function resetCalibration() {
    if (state.calibStep !== 0) {
      cancelCalibration();
      return;
    }
    if (!state.defaultGeo) return;
    changeGeo(state.defaultGeo);
    updateUIInputsFromState();
    showToast('Grid reset to its starting position.', 'success');
  }

  function updateCalibrationUI() {
    const { cols, rows } = state.geo;
    const isActive = state.calibStep !== 0;

    if (state.calibStep === 1) {
      calibStatusBadge.textContent = 'Step 1/2: Top-Left';
      calibrationPromptText.innerHTML = `<strong>Step 1:</strong> Click the <strong>top-left grid intersection (0, 0)</strong> on the scanned chart.`;
    } else if (state.calibStep === 2) {
      calibStatusBadge.textContent = 'Step 2/2: Bottom-Right';
      calibrationPromptText.innerHTML = `<strong>Step 2:</strong> Now click the <strong>bottom-right intersection (Col: ${cols}, Row: ${rows})</strong>.`;
    } else {
      calibStatusBadge.textContent = state.isCalibrated ? 'Calibrated' : 'Ready';
      calibrationPromptText.innerHTML = `Set the columns and rows, then click <strong>"Calibrate (2 Points)"</strong> to align the grid. Drag the pins or use the arrow keys to fine-tune.`;
      hideLoupe();
    }

    calibStatusBadge.classList.toggle('waiting', isActive);
    calibrationBanner.classList.toggle('calibrating', isActive);
    btnStartCalibrateText.textContent = isActive ? 'Cancel' : 'Calibrate (2 Points)';
    updateCursor();
  }

  function handleCalibrationClick(point) {
    if (state.calibStep === 1) {
      state.calibPoint = point;
      state.calibStep = 2;
      updateCalibrationUI();
      render();
      return;
    }

    const { cols, rows } = state.geo;
    const next = geoFromCorners(state.calibPoint, point, cols, rows);
    if (next.cellW < 1 || next.cellH < 1) {
      showToast('That point must be below and to the right of the first one.', 'warning');
      return;
    }
    state.calibStep = 0;
    state.calibPoint = null;
    state.isCalibrated = true;
    changeGeo(next);
    updateUIInputsFromState();
    updateCalibrationUI();
    showToast(`Calibrated! Cell size: ${next.cellW.toFixed(2)} × ${next.cellH.toFixed(2)} px`, 'success');
  }

  function dragPinTo(point) {
    const { cols, rows } = state.geo;
    let [p1, p2] = gridCorners(state.geo);
    // Keep cells at least 1px so the pins can never cross
    if (state.draggingPin === 1) {
      p1 = { x: Math.min(point.x, p2.x - cols), y: Math.min(point.y, p2.y - rows) };
    } else {
      p2 = { x: Math.max(point.x, p1.x + cols), y: Math.max(point.y, p1.y + rows) };
    }
    changeGeo(geoFromCorners(p1, p2, cols, rows));
    updateUIInputsFromState();
  }

  function pinAt(point) {
    if (state.viewMode !== 'grid') return null; // pins are only visible here
    const radius = 14 / state.zoom;
    const hits = gridCorners(state.geo).map(p => Math.hypot(point.x - p.x, point.y - p.y) <= radius);
    return hits[0] ? 1 : hits[1] ? 2 : null;
  }

  // --- Magnifier Loupe Rendering ---
  function hideLoupe() {
    magnifierLoupe.style.display = 'none';
  }

  function updateLoupe(imgX, imgY, screenX, screenY) {
    magnifierLoupe.style.display = 'block';

    // The loupe is positioned inside the viewport, so convert from window coordinates
    const rect = viewport.getBoundingClientRect();
    const loupeSize = 140;
    const pad = 24;
    let lx = screenX - rect.left + pad;
    let ly = screenY - rect.top - loupeSize - pad;
    if (lx + loupeSize > rect.width) lx -= loupeSize + pad * 2;
    if (ly < 0) ly += loupeSize + pad * 2;

    magnifierLoupe.style.left = `${lx}px`;
    magnifierLoupe.style.top = `${ly}px`;

    // Render 5x zoomed view
    const zoomLevel = 5;
    const sWidth = loupeCanvas.width / zoomLevel;
    const sHeight = loupeCanvas.height / zoomLevel;

    loupeCtx.imageSmoothingEnabled = false;
    loupeCtx.clearRect(0, 0, loupeCanvas.width, loupeCanvas.height);
    loupeCtx.drawImage(
      state.img,
      imgX - sWidth / 2, imgY - sHeight / 2, sWidth, sHeight,
      0, 0, loupeCanvas.width, loupeCanvas.height
    );

    loupeCoord.textContent = `X: ${Math.round(imgX)}, Y: ${Math.round(imgY)}`;
  }

  // --- Rendering Pipeline ---
  let renderQueued = false;

  // Redraw at most once per frame, however many events ask for it
  function render() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      draw();
    });
  }

  function applyTransform() {
    canvas.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
    // Crisp pixels when zoomed in, smooth when zoomed out (avoids broken grid lines)
    canvas.style.imageRendering = state.zoom >= 1 ? '' : 'auto';
    zoomLevelText.textContent = `${Math.round(state.zoom * 100)}%`;
  }

  function draw() {
    if (!state.img) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (state.viewMode === 'pixelart') {
      renderPixelArt();
    } else {
      ctx.drawImage(state.img, 0, 0);
      if (state.viewMode === 'compare') renderCompareOverlay();
      else renderAlignmentOverlay();
    }
    renderClusterHighlight();
  }

  function renderAlignmentOverlay() {
    const { cols, rows, cellW, cellH } = state.geo;
    const [p1, p2] = gridCorners(state.geo);
    const lineScale = 1 / Math.min(1, state.zoom); // keep lines visible when zoomed out
    const majorColor = state.gridColor.replace(/[\d.]+\)$/, '1)');

    const strokeLines = (isMajorPass) => {
      ctx.beginPath();
      for (let c = 0; c <= cols; c++) {
        if ((chkMajorLines.checked && c % 10 === 0) !== isMajorPass) continue;
        const x = p1.x + c * cellW;
        ctx.moveTo(x, p1.y);
        ctx.lineTo(x, p2.y);
      }
      for (let r = 0; r <= rows; r++) {
        if ((chkMajorLines.checked && r % 10 === 0) !== isMajorPass) continue;
        const y = p1.y + r * cellH;
        ctx.moveTo(p1.x, y);
        ctx.lineTo(p2.x, y);
      }
      ctx.lineWidth = (isMajorPass ? 2.2 : 0.8) * lineScale;
      ctx.strokeStyle = isMajorPass ? majorColor : state.gridColor;
      ctx.stroke();
    };
    strokeLines(false);
    strokeLines(true);

    // Calibration pins: while picking points, show only what has been clicked
    if (state.calibStep === 0) {
      renderPin(p1, '#10b981', '0,0');
      renderPin(p2, '#ff0055', `${cols},${rows}`);
    } else if (state.calibPoint) {
      renderPin(state.calibPoint, '#10b981', '0,0');
    }
  }

  function renderPin({ x, y }, color, label) {
    const radius = 6;
    ctx.save();
    // Draw at a constant on-screen size
    ctx.translate(x, y);
    ctx.scale(1 / state.zoom, 1 / state.zoom);

    // Glowing outer ring
    ctx.beginPath();
    ctx.arc(0, 0, radius + 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();

    // Solid inner dot
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Crosshair lines
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-12, 0); ctx.lineTo(12, 0);
    ctx.moveTo(0, -12); ctx.lineTo(0, 12);
    ctx.stroke();

    // Pin Label tag
    ctx.font = 'bold 11px JetBrains Mono, monospace';
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    const textW = ctx.measureText(label).width;
    ctx.fillRect(10, -16, textW + 8, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, 14, -4);
    ctx.restore();
  }

  // Cell rectangle snapped to whole pixels, sharing edges with its neighbours
  function cellRect(geo, r, c) {
    const x = Math.round(geo.offsetX + c * geo.cellW);
    const y = Math.round(geo.offsetY + r * geo.cellH);
    return [
      x,
      y,
      Math.max(1, Math.round(geo.offsetX + (c + 1) * geo.cellW) - x),
      Math.max(1, Math.round(geo.offsetY + (r + 1) * geo.cellH) - y)
    ];
  }

  function renderPixelArt() {
    if (!state.matrix) return;
    forEachVisibleCell(state.matrix, (r, c, cluster) => {
      ctx.fillStyle = cluster.currentHex;
      ctx.fillRect(...cellRect(state.matrix.geo, r, c));
    });
  }

  function renderCompareOverlay() {
    if (!state.matrix) return;
    ctx.save();
    ctx.globalAlpha = parseFloat(compareOpacity.value) / 100;
    renderPixelArt();
    ctx.restore();

    // Grid boundary indicator
    const [p1, p2] = gridCorners(state.matrix.geo);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
  }

  function renderClusterHighlight() {
    if (state.highlightClusterId === null || !state.matrix) return;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    forEachVisibleCell(state.matrix, (r, c, cluster) => {
      if (cluster.id !== state.highlightClusterId) return;
      const rect = cellRect(state.matrix.geo, r, c);
      ctx.fillRect(...rect);
      ctx.strokeRect(...rect);
    });
    ctx.restore();
  }

  // --- Matrix Helpers ---
  // The colour cluster shown in a cell, or null if the cell is empty
  function visibleCluster(matrix, cell) {
    if (cell.erased) return null;
    const cluster = matrix.byId.get(cell.clusterId);
    return cluster && !cluster.isEmpty ? cluster : null;
  }

  function forEachVisibleCell(matrix, fn) {
    matrix.cells.forEach((row, r) => row.forEach((cell, c) => {
      const cluster = visibleCluster(matrix, cell);
      if (cluster) fn(r, c, cluster);
    }));
  }

  function recountClusters(matrix) {
    for (const cl of matrix.clusters) cl.count = 0;
    for (const row of matrix.cells) {
      for (const cell of row) {
        if (!cell.erased && cell.clusterId !== null) matrix.byId.get(cell.clusterId).count++;
      }
    }
  }

  function setMatrix(matrix) {
    state.matrix = matrix;
    state.selectedClusterId = null;
    state.highlightClusterId = null;
    panelPalette.style.display = matrix ? 'block' : 'none';
    panelExport.style.display = matrix ? 'block' : 'none';
    if (matrix) populatePaletteUI();
    else if (state.viewMode !== 'grid') switchViewMode('grid');
    updateMatrixStatus();
    render();
  }

  // Tell the user when the grid has moved since the colours were sampled
  function updateMatrixStatus() {
    const isStale = !!state.matrix &&
      Object.keys(state.geo).some(key => state.geo[key] !== state.matrix.geo[key]);
    staleNotice.style.display = isStale ? 'block' : 'none';
  }

  // --- Undo / Redo ---
  function pushHistory(undo, redo) {
    state.undoStack.push({ undo, redo });
    if (state.undoStack.length > MAX_HISTORY) state.undoStack.shift();
    state.redoStack = [];
    updateHistoryButtons();
  }

  function clearHistory() {
    state.undoStack = [];
    state.redoStack = [];
    updateHistoryButtons();
  }

  function stepHistory(from, to, action) {
    if (state.stroke) return; // finish the current stroke first
    const entry = from.pop();
    if (!entry) return;
    entry[action]();
    to.push(entry);
    updateHistoryButtons();
    if (state.matrix) {
      recountClusters(state.matrix);
      populatePaletteUI();
    }
    render();
  }

  const undo = () => stepHistory(state.undoStack, state.redoStack, 'undo');
  const redo = () => stepHistory(state.redoStack, state.undoStack, 'redo');

  function updateHistoryButtons() {
    btnUndo.disabled = state.undoStack.length === 0;
    btnRedo.disabled = state.redoStack.length === 0;
  }

  // --- Color Extraction & Clustering Engine ---
  async function processGridColors() {
    if (!state.img) {
      showToast('No image loaded to process.', 'warning');
      return;
    }

    const token = loadToken;
    const image = state.imageData;
    const geo = { ...state.geo };
    const sampleFraction = parseInt(sampleRatioInput.value) / 100;
    const darkFraction = parseInt(darkDiscardInput.value) / 100;
    const tolerance = parseFloat(colorToleranceInput.value);
    const totalCells = geo.cols * geo.rows;
    const startTime = performance.now();

    btnProcessGrid.disabled = true;
    progressContainer.style.display = 'block';
    progressBar.style.width = '0%';
    progressText.textContent = 'Sampling cells (Trimmed Mean)...';

    try {
      const colors = [];
      let frameStart = performance.now();
      for (let r = 0; r < geo.rows; r++) {
        for (let c = 0; c < geo.cols; c++) {
          colors.push(StitchCore.sampleCell(image, geo, c, r, sampleFraction, darkFraction));
        }
        // Let the browser breathe about once per frame
        if (performance.now() - frameStart > 12) {
          const progress = Math.round((colors.length / totalCells) * 100);
          progressBar.style.width = `${progress}%`;
          progressText.textContent = `Processing cell ${colors.length}/${totalCells} (${progress}%)`;
          await new Promise(resolve => setTimeout(resolve));
          if (token !== loadToken) return; // another image was loaded meanwhile
          frameStart = performance.now();
        }
      }

      const { clusters, assignments } = StitchCore.clusterColors(colors, tolerance);
      if (clusters.length === 0) {
        showToast('The grid does not cover any part of the image.', 'warning');
        return;
      }

      const matrix = {
        geo,
        clusters: clusters.map(({ r, g, b, count }, i) => ({
          id: i + 1,
          count,
          avgRgb: { r, g, b },
          currentHex: rgbToHex(r, g, b),
          isEmpty: false
        })),
        cells: Array.from({ length: geo.rows }, (_, r) =>
          Array.from({ length: geo.cols }, (_, c) => {
            const index = assignments[r * geo.cols + c];
            return { clusterId: index < 0 ? null : index + 1, erased: index < 0 };
          }))
      };
      matrix.byId = new Map(matrix.clusters.map(cl => [cl.id, cl]));

      // Reprocessing replaces manual edits, so make it undoable
      const previous = state.matrix;
      if (previous) pushHistory(() => setMatrix(previous), () => setMatrix(matrix));

      state.stroke = null;
      setMatrix(matrix);
      switchViewMode('pixelart');
      const elapsed = Math.round(performance.now() - startTime);
      showToast(`Matrix generated in ${elapsed}ms: ${clusters.length} distinct colors.`, 'success');
    } finally {
      progressContainer.style.display = 'none';
      btnProcessGrid.disabled = false;
    }
  }

  // --- Palette Remap UI & Interactions ---
  function populatePaletteUI() {
    const { clusters, geo } = state.matrix;
    const totalCells = geo.cols * geo.rows;
    clusterList.innerHTML = '';
    clusterCountBadge.textContent = `${clusters.length} Colors`;
    // The hovered row is about to be replaced and will never fire "mouseleave"
    state.highlightClusterId = null;

    clusters.forEach((cl, index) => {
      const pct = ((cl.count / totalCells) * 100).toFixed(1);
      const item = document.createElement('div');
      item.className = 'cluster-item';
      item.classList.toggle('is-empty', cl.isEmpty);
      item.classList.toggle('highlighted', cl.id === state.selectedClusterId);
      item.dataset.clusterId = cl.id;

      // Color swatch + native color picker
      const left = document.createElement('div');
      left.className = 'cluster-left';

      const swatchBox = document.createElement('div');
      swatchBox.className = 'color-swatch-box';
      swatchBox.style.backgroundColor = cl.currentHex;

      const colorInput = document.createElement('input');
      colorInput.type = 'color';
      colorInput.className = 'color-picker-native';
      colorInput.value = cl.currentHex;
      colorInput.title = 'Click to assign clean replacement color';

      // Preview while picking; record one undo step when the picker is done
      let committedHex = cl.currentHex;
      colorInput.addEventListener('input', () => {
        cl.currentHex = colorInput.value;
        swatchBox.style.backgroundColor = cl.currentHex;
        hexText.textContent = cl.currentHex.toUpperCase();
        render();
      });
      colorInput.addEventListener('change', () => {
        const before = committedHex;
        const after = colorInput.value;
        if (before === after) return;
        committedHex = after;
        pushHistory(() => { cl.currentHex = before; }, () => { cl.currentHex = after; });
      });
      colorInput.addEventListener('click', (e) => e.stopPropagation());

      swatchBox.appendChild(colorInput);

      const meta = document.createElement('div');
      meta.className = 'cluster-meta';

      const hexText = document.createElement('span');
      hexText.className = 'cluster-hex';
      hexText.textContent = cl.currentHex.toUpperCase();

      const statsText = document.createElement('span');
      statsText.className = 'cluster-stats';
      statsText.textContent = `#${index + 1} • ${cl.count} cells (${pct}%)`;

      meta.appendChild(hexText);
      meta.appendChild(statsText);

      left.appendChild(swatchBox);
      left.appendChild(meta);

      // Actions: Mark as Empty / Background
      const actions = document.createElement('div');
      actions.className = 'cluster-actions';

      const btnToggleEmpty = document.createElement('button');
      btnToggleEmpty.type = 'button';
      btnToggleEmpty.className = `btn-icon-subtle ${cl.isEmpty ? 'active' : ''}`;
      btnToggleEmpty.title = cl.isEmpty ? 'Restore cells (Unmark Empty)' : 'Mark as Empty / Canvas Background';
      btnToggleEmpty.innerHTML = cl.isEmpty
        ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>'
        : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

      btnToggleEmpty.addEventListener('click', (e) => {
        e.stopPropagation();
        setClusterEmpty(cl, !cl.isEmpty);
      });

      actions.appendChild(btnToggleEmpty);

      item.appendChild(left);
      item.appendChild(actions);

      // Swatch hover highlights matching cells on canvas
      item.addEventListener('mouseenter', () => {
        state.highlightClusterId = cl.id;
        render();
      });
      item.addEventListener('mouseleave', () => {
        state.highlightClusterId = null;
        render();
      });

      // Swatch click selects this cluster as active drawing color
      item.addEventListener('click', () => {
        selectCluster(cl.id);
        setDrawingTool('brush');
      });

      clusterList.appendChild(item);
    });
  }

  function selectCluster(clusterId) {
    state.selectedClusterId = clusterId;
    clusterList.querySelectorAll('.cluster-item').forEach(el => {
      const isSelected = Number(el.dataset.clusterId) === clusterId;
      el.classList.toggle('highlighted', isSelected);
      if (isSelected) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function setClusterEmpty(cl, isEmpty) {
    const apply = (value) => () => { cl.isEmpty = value; };
    apply(isEmpty)();
    pushHistory(apply(!isEmpty), apply(isEmpty));
    populatePaletteUI();
    render();
    showToast(isEmpty ? 'Cluster marked as canvas background.' : 'Cluster restored.', 'success');
  }

  function autoDetectBackground() {
    if (!state.matrix) return;
    // The most frequent color is taken to be the bare fabric
    const largest = state.matrix.clusters.reduce((a, b) => (b.count > a.count ? b : a));
    if (largest.isEmpty) {
      showToast('The largest color is already marked as background.', 'info');
      return;
    }
    setClusterEmpty(largest, true);
  }

  // --- Export Engine ---
  function buildExportCanvas() {
    const { cols, rows } = state.matrix.geo;
    const scale = parseInt(exportScaleSelect.value) || 1;
    const out = document.createElement('canvas');
    out.width = cols * scale;
    out.height = rows * scale;
    const outCtx = out.getContext('2d');

    // Solid background if transparency is unchecked
    if (!chkTransparentBg.checked) {
      outCtx.fillStyle = '#ffffff';
      outCtx.fillRect(0, 0, out.width, out.height);
    }

    forEachVisibleCell(state.matrix, (r, c, cluster) => {
      outCtx.fillStyle = cluster.currentHex;
      outCtx.fillRect(c * scale, r * scale, scale, scale);
    });

    // Optional grid lines, as whole pixels so they stay crisp
    if (chkExportGrid.checked && scale >= 3) {
      outCtx.fillStyle = 'rgba(0, 0, 0, 0.15)';
      for (let c = 0; c <= cols; c++) {
        outCtx.fillRect(Math.min(c * scale, out.width - 1), 0, 1, out.height);
      }
      for (let r = 0; r <= rows; r++) {
        outCtx.fillRect(0, Math.min(r * scale, out.height - 1), out.width, 1);
      }
    }
    return { out, scale };
  }

  function canvasToPngBlob(source) {
    return new Promise((resolve, reject) => {
      source.toBlob(
        blob => (blob ? resolve(blob) : reject(new Error('Image is too large for this browser'))),
        'image/png'
      );
    });
  }

  function downloadBlob(blob, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }

  async function exportPixelMatrixPng() {
    if (!state.matrix) return;
    const { cols, rows } = state.matrix.geo;
    const { out, scale } = buildExportCanvas();
    try {
      downloadBlob(await canvasToPngBlob(out), `stitch_matrix_${cols}x${rows}_${scale}x.png`);
      showToast(`Exported PNG (${out.width} × ${out.height} px)!`, 'success');
    } catch (err) {
      showToast('Export failed: the image is too large. Try a smaller scale.', 'danger');
    }
  }

  async function copyPngToClipboard() {
    if (!state.matrix) return;
    if (!navigator.clipboard || !window.ClipboardItem) {
      showToast('Copying images needs HTTPS or localhost. Use Export PNG instead.', 'warning');
      return;
    }
    try {
      const { out } = buildExportCanvas();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': canvasToPngBlob(out) })]);
      showToast('Image copied to clipboard!', 'success');
    } catch (err) {
      showToast('Failed to copy to clipboard.', 'danger');
    }
  }

  function exportMatrixJson() {
    if (!state.matrix) return;
    const { geo, clusters, cells } = state.matrix;

    const exportData = {
      app: 'StitchGrid Studio',
      dimensions: { cols: geo.cols, rows: geo.rows },
      clusters: clusters.map(c => ({
        id: c.id,
        hex: c.currentHex,
        rgb: c.avgRgb,
        count: c.count,
        isEmpty: c.isEmpty
      })),
      matrix: cells.map(row => row.map(cell => {
        const cluster = visibleCluster(state.matrix, cell);
        return cluster && { clusterId: cluster.id, hex: cluster.currentHex };
      }))
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `stitch_matrix_${geo.cols}x${geo.rows}.json`);
    showToast('JSON metadata exported!', 'success');
  }

  // --- Zoom & Pan Viewport Helpers ---
  function fitCanvasToViewport() {
    if (!state.img) return;
    const pad = 40;
    const vW = viewport.clientWidth;
    const vH = viewport.clientHeight;
    const scale = Math.min((vW - pad * 2) / canvas.width, (vH - pad * 2) / canvas.height, 1);
    state.zoom = Math.max(scale, 0.02);
    state.panX = Math.round((vW - canvas.width * state.zoom) / 2);
    state.panY = Math.round((vH - canvas.height * state.zoom) / 2);
    applyTransform();
    render();
  }

  function setZoom(factor, centerX, centerY) {
    if (!state.img) return;
    const prevZoom = state.zoom;
    const nextZoom = Math.min(Math.max(factor, 0.02), 10.0);

    const rect = viewport.getBoundingClientRect();
    const cx = centerX !== undefined ? centerX - rect.left : viewport.clientWidth / 2;
    const cy = centerY !== undefined ? centerY - rect.top : viewport.clientHeight / 2;

    state.panX = cx - (cx - state.panX) * (nextZoom / prevZoom);
    state.panY = cy - (cy - state.panY) * (nextZoom / prevZoom);
    state.zoom = nextZoom;
    applyTransform();
    render(); // pins and lines are drawn relative to the zoom
  }

  function updateCursor() {
    const canPan = state.isPanningMode || state.isSpaceHeld;
    canvasWrapper.style.cursor =
      state.isDraggingPan ? 'grabbing' : canPan ? 'grab' : state.calibStep !== 0 ? 'none' : 'crosshair';
  }

  // --- Coordinate Mapping Helpers ---
  function screenToImageCoords(screenX, screenY) {
    const rect = canvasWrapper.getBoundingClientRect();
    return {
      x: (screenX - rect.left - state.panX) / state.zoom,
      y: (screenY - rect.top - state.panY) / state.zoom
    };
  }

  // --- Canvas Interaction & Painting ---
  function handleCanvasPointerDown(e) {
    if (!state.img || !e.isPrimary) return;

    // Middle click, held Space or the Pan tool all pan the view
    if (e.button === 1 || (e.button === 0 && (state.isSpaceHeld || state.isPanningMode))) {
      e.preventDefault();
      state.isDraggingPan = true;
      state.panStart = { x: e.clientX, y: e.clientY, panX: state.panX, panY: state.panY };
      updateCursor();
      return;
    }
    if (e.button !== 0) return;

    const point = screenToImageCoords(e.clientX, e.clientY);

    if (state.calibStep !== 0) {
      handleCalibrationClick(point);
      return;
    }

    state.draggingPin = pinAt(point);
    if (state.draggingPin) return;

    if (state.viewMode !== 'grid' && state.matrix) startTool(point);
  }

  function handleCanvasPointerMove(e) {
    if (!state.img || !e.isPrimary) return;

    if (state.isDraggingPan) {
      state.panX = state.panStart.panX + e.clientX - state.panStart.x;
      state.panY = state.panStart.panY + e.clientY - state.panStart.y;
      applyTransform();
      return;
    }

    const point = screenToImageCoords(e.clientX, e.clientY);
    const isOverCanvas = canvasWrapper.contains(e.target);

    if (state.draggingPin) dragPinTo(point);
    if (state.draggingPin || (state.calibStep !== 0 && isOverCanvas)) {
      updateLoupe(point.x, point.y, e.clientX, e.clientY);
    } else {
      hideLoupe();
    }

    if (state.stroke) continueStroke(point);
    updateCellInspector(isOverCanvas ? point : null);
  }

  function handleCanvasPointerUp() {
    if (state.draggingPin) hideLoupe();
    state.isDraggingPan = false;
    state.draggingPin = null;
    endStroke();
    updateCursor();
  }

  function startTool(point) {
    if (state.activeTool === 'pointer') {
      // Pick cluster on click
      const pos = cellAt(state.matrix.geo, point.x, point.y);
      const cell = pos && state.matrix.cells[pos.r][pos.c];
      if (cell && cell.clusterId !== null) selectCluster(cell.clusterId);
      return;
    }
    if (state.activeTool === 'brush' && state.selectedClusterId === null) {
      showToast('Pick a color from the palette first.', 'warning');
      return;
    }
    state.stroke = { matrix: state.matrix, changes: new Map(), lastCell: null };
    continueStroke(point);
  }

  function continueStroke(point) {
    const { matrix, lastCell } = state.stroke;
    const pos = cellAt(matrix.geo, point.x, point.y);
    state.stroke.lastCell = pos;
    if (!pos) return;

    // Fill in the cells skipped by a fast mouse movement
    const from = lastCell || pos;
    const steps = Math.max(Math.abs(pos.r - from.r), Math.abs(pos.c - from.c), 1);
    for (let i = 0; i <= steps; i++) {
      const r = Math.round(from.r + (pos.r - from.r) * i / steps);
      const c = Math.round(from.c + (pos.c - from.c) * i / steps);
      paintCell(matrix.cells[r][c]);
    }
    render();
  }

  function paintCell(cell) {
    const after = state.activeTool === 'eraser'
      ? { clusterId: cell.clusterId, erased: true }
      : { clusterId: state.selectedClusterId, erased: false };
    if (cell.clusterId === after.clusterId && cell.erased === after.erased) return;

    const { changes } = state.stroke;
    const before = changes.has(cell) ? changes.get(cell).before : { ...cell };
    changes.set(cell, { before, after });
    Object.assign(cell, after);
  }

  function endStroke() {
    if (!state.stroke) return;
    const { matrix, changes } = state.stroke;
    state.stroke = null;
    if (changes.size === 0) return;

    const apply = (which) => () => {
      for (const [cell, change] of changes) Object.assign(cell, change[which]);
    };
    pushHistory(apply('before'), apply('after'));
    recountClusters(matrix);
    populatePaletteUI();
  }

  function updateCellInspector(point) {
    // Before processing (or while aligning) only the coordinates are meaningful
    const matrix = state.viewMode === 'grid' ? null : state.matrix;
    const pos = point && cellAt(matrix ? matrix.geo : state.geo, point.x, point.y);
    cellInspector.style.display = pos ? 'flex' : 'none';
    if (!pos) return;

    const cluster = matrix && visibleCluster(matrix, matrix.cells[pos.r][pos.c]);
    inspectorCoords.textContent = `Col: ${pos.c}, Row: ${pos.r}`;
    inspectorHex.textContent = cluster ? cluster.currentHex : matrix ? 'Empty' : '';
    inspectorDot.style.backgroundColor = cluster ? cluster.currentHex : 'transparent';
  }

  // --- View Mode Switcher ---
  function switchViewMode(mode) {
    if (mode !== 'grid' && !state.matrix) {
      showToast('Process the grid first to see the pixel art.', 'warning');
      return;
    }
    if (mode !== 'grid' && state.calibStep !== 0) cancelCalibration();

    state.viewMode = mode;
    viewModeGroup.querySelectorAll('.seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    compareControl.style.display = mode === 'compare' ? 'flex' : 'none';
    render();
  }

  function setDrawingTool(tool) {
    state.activeTool = tool;
    toolPointer.classList.toggle('active', tool === 'pointer');
    toolBrush.classList.toggle('active', tool === 'brush');
    toolEraser.classList.toggle('active', tool === 'eraser');
  }

  // --- Keyboard Shortcuts & Event Listeners ---
  function setupEventListeners() {
    // Mode Switcher
    viewModeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (btn) switchViewMode(btn.dataset.mode);
    });

    // Calibration Buttons
    btnStartCalibrate.addEventListener('click', () => {
      if (state.calibStep !== 0) cancelCalibration();
      else startCalibration();
    });
    btnResetCalibrate.addEventListener('click', resetCalibration);

    // Grid parameters: apply valid values while typing, tidy the text on blur
    for (const { input, key, parse } of geoInputs) {
      input.addEventListener('input', () => {
        const value = parse(input.value);
        if (Number.isNaN(value)) return;
        changeGeo({ [key]: value });
        if (state.calibStep !== 0) updateCalibrationUI();
      });
      input.addEventListener('change', updateUIInputsFromState);
    }

    // Fine-Tuning Step Size selector
    stepSizeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      stepSizeGroup.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      state.tuningStep = parseFloat(btn.dataset.step);
    });

    // D-Pad Offset buttons
    btnShiftUp.addEventListener('click', () => adjustOffset(0, -state.tuningStep));
    btnShiftDown.addEventListener('click', () => adjustOffset(0, state.tuningStep));
    btnShiftLeft.addEventListener('click', () => adjustOffset(-state.tuningStep, 0));
    btnShiftRight.addEventListener('click', () => adjustOffset(state.tuningStep, 0));
    btnZeroOffset.addEventListener('click', () => {
      changeGeo({ offsetX: 0, offsetY: 0 });
      updateUIInputsFromState();
    });

    // Micro Scaling buttons
    const scaleFactor = 0.05;
    btnScaleWMinus.addEventListener('click', () => adjustCellSize(-scaleFactor, 0));
    btnScaleWPlus.addEventListener('click', () => adjustCellSize(scaleFactor, 0));
    btnScaleHMinus.addEventListener('click', () => adjustCellSize(0, -scaleFactor));
    btnScaleHPlus.addEventListener('click', () => adjustCellSize(0, scaleFactor));

    // Overlay line color dots
    colorDots.forEach(dot => {
      dot.addEventListener('click', () => {
        colorDots.forEach(d => d.classList.remove('active'));
        dot.classList.add('active');
        state.gridColor = dot.dataset.color;
        render();
      });
    });

    chkMajorLines.addEventListener('change', render);

    // Extraction Sliders
    [sampleRatioInput, darkDiscardInput, colorToleranceInput].forEach(slider => {
      slider.addEventListener('input', updateSliderLabels);
    });

    // Process Grid Button
    btnProcessGrid.addEventListener('click', processGridColors);

    // Palette Tools
    toolPointer.addEventListener('click', () => setDrawingTool('pointer'));
    toolBrush.addEventListener('click', () => setDrawingTool('brush'));
    toolEraser.addEventListener('click', () => setDrawingTool('eraser'));
    btnAutoBackground.addEventListener('click', autoDetectBackground);
    btnUndo.addEventListener('click', undo);
    btnRedo.addEventListener('click', redo);

    // Export Buttons
    btnExportPng.addEventListener('click', exportPixelMatrixPng);
    btnCopyClipboard.addEventListener('click', copyPngToClipboard);
    btnExportJson.addEventListener('click', exportMatrixJson);

    // Canvas Pointer events (mouse, pen and touch)
    canvasWrapper.addEventListener('pointerdown', handleCanvasPointerDown);
    window.addEventListener('pointermove', handleCanvasPointerMove);
    window.addEventListener('pointerup', handleCanvasPointerUp);
    window.addEventListener('pointercancel', handleCanvasPointerUp);
    // Stop middle-click autoscroll from fighting with panning
    canvasWrapper.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });

    // Zoom & Pan Wheel handler
    canvasWrapper.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.deltaY === 0) return;
      setZoom(e.deltaY < 0 ? state.zoom * 1.15 : state.zoom / 1.15, e.clientX, e.clientY);
    }, { passive: false });

    btnZoomIn.addEventListener('click', () => setZoom(state.zoom * 1.25));
    btnZoomOut.addEventListener('click', () => setZoom(state.zoom / 1.25));
    btnZoomFit.addEventListener('click', fitCanvasToViewport);
    btnTogglePan.addEventListener('click', () => {
      state.isPanningMode = !state.isPanningMode;
      btnTogglePan.classList.toggle('active', state.isPanningMode);
      updateCursor();
    });

    compareOpacity.addEventListener('input', render);

    // Keyboard Shortcuts
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', (e) => {
      if (e.key !== ' ' || !state.isSpaceHeld) return;
      e.preventDefault(); // don't also "click" the focused button
      releaseSpace();
    });
    window.addEventListener('blur', releaseSpace);

    // Modal Help
    btnHelp.addEventListener('click', () => shortcutsDialog.showModal());
    btnCloseModal.addEventListener('click', () => shortcutsDialog.close());
    shortcutsDialog.addEventListener('click', (e) => {
      if (e.target === shortcutsDialog) shortcutsDialog.close();
    });
  }

  function releaseSpace() {
    state.isSpaceHeld = false;
    updateCursor();
  }

  function adjustOffset(dx, dy) {
    changeGeo({ offsetX: state.geo.offsetX + dx, offsetY: state.geo.offsetY + dy });
    updateUIInputsFromState();
  }

  function adjustCellSize(dw, dh) {
    changeGeo({
      cellW: Math.max(0.1, state.geo.cellW + dw),
      cellH: Math.max(0.1, state.geo.cellH + dh)
    });
    updateUIInputsFromState();
  }

  function isEditingField(el) {
    if (el.tagName === 'INPUT') return !['checkbox', 'color', 'file'].includes(el.type);
    return el.tagName === 'SELECT' || el.tagName === 'TEXTAREA';
  }

  function handleKeyDown(e) {
    // Skip if user is typing in a form input
    if (isEditingField(document.activeElement)) return;

    if (e.key === '?') {
      if (shortcutsDialog.open) shortcutsDialog.close();
      else shortcutsDialog.showModal();
      return;
    }
    if (shortcutsDialog.open) return;

    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        e.preventDefault();
        if (key === 'y' || e.shiftKey) redo();
        else undo();
      }
      return; // leave every other browser shortcut alone
    }

    if (!state.img) return;

    // Only take over Space above the canvas, so it still activates focused buttons elsewhere
    if (e.key === ' ' && (state.isSpaceHeld || canvasWrapper.matches(':hover'))) {
      e.preventDefault();
      state.isSpaceHeld = true;
      updateCursor();
      return;
    }

    switch (e.key) {
      case 'Escape': if (state.calibStep !== 0) cancelCalibration(); return;
      case '1': switchViewMode('grid'); return;
      case '2': switchViewMode('pixelart'); return;
      case '3': switchViewMode('compare'); return;
      case '+': case '=': setZoom(state.zoom * 1.25); return;
      case '-': setZoom(state.zoom / 1.25); return;
      case '0': fitCanvasToViewport(); return;
    }

    const direction = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]
    }[e.key];
    if (!direction) return;
    e.preventDefault();

    const [dx, dy] = direction;
    if (e.shiftKey) {
      // Shift + Arrows for fine scaling
      const step = e.altKey ? 0.01 : 0.05;
      adjustCellSize(dx * step, dy * step);
    } else {
      // Normal Arrows for Offset shifting
      const step = e.altKey ? 0.05 : state.tuningStep;
      adjustOffset(dx * step, dy * step);
    }
  }

  // --- Utility Functions ---
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => Math.min(255, Math.max(0, x)).toString(16).padStart(2, '0')).join('');
  }

  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
