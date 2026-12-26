/* ============================================================
   Mockup Studio — Application Logic
   Vanilla JS + Canvas 2D. No external dependencies.
   ============================================================ */

(() => {
  "use strict";

  /* ---------------------------------------------------------
     State
     --------------------------------------------------------- */
  const state = {
    image: null,          // HTMLImageElement
    device: "laptop",     // laptop | desktop | smartphone | tablet
    frameColor: "#1b1d22",
    bg: {
      mode: "solid",      // solid | gradient | pattern
      solid: "#0f1115",
      g1: "#4f46e5",
      g2: "#06b6d4",
      angle: 135,
      pattern: "dots",
      patternBase: "#11131a",
      patternAccent: "#3a3f52",
    },
    transform: {
      scale: 100,   // percent
      posX: 0,      // -100..100
      posY: 0,      // -100..100
      align: "cover", // cover | contain | top
    },
    effects: {
      radius: 14,
      shadow: 55,
      padding: 90,
      reflection: false,
    },
    exportFormat: "png",
    exportQuality: 92,
    exportRes: 2,
  };

  const BASE_W = 1600;
  const BASE_H = 1200;

  /* ---------------------------------------------------------
     DOM refs
     --------------------------------------------------------- */
  const $ = (sel) => document.querySelector(sel);
  const $all = (sel) => Array.from(document.querySelectorAll(sel));

  const canvas = $("#mockCanvas");
  const ctx = canvas.getContext("2d");
  const emptyHint = $("#emptyHint");
  const dropZone = $("#dropZone");
  const fileInput = $("#fileInput");
  const uploadContent = $("#uploadContent");
  const uploadThumb = $("#uploadThumb");
  const replaceImgBtn = $("#replaceImgBtn");
  const toastEl = $("#toast");
  const canvasDimsEl = $("#canvasDims");

  /* ---------------------------------------------------------
     Utility
     --------------------------------------------------------- */
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function hexToRgba(hex, alpha) {
    const h = hex.replace("#", "");
    const bigint = parseInt(h.length === 3
      ? h.split("").map(c => c + c).join("")
      : h, 16);
    const r = (bigint >> 16) & 255, g = (bigint >> 8) & 255, b = bigint & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function lighten(hex, amt) {
    const h = hex.replace("#", "");
    const num = parseInt(h.length === 3 ? h.split("").map(c=>c+c).join("") : h, 16);
    let r = (num >> 16) + amt, g = ((num >> 8) & 0x00FF) + amt, b = (num & 0x0000FF) + amt;
    r = clamp(r, 0, 255); g = clamp(g, 0, 255); b = clamp(b, 0, 255);
    return `rgb(${r},${g},${b})`;
  }

  function roundRectPath(c, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  }

  /* ---------------------------------------------------------
     Background rendering
     --------------------------------------------------------- */
  function getGradientCoords(angle, w, h) {
    const rad = (angle * Math.PI) / 180;
    const dx = Math.sin(rad), dy = -Math.cos(rad);
    const cx = w / 2, cy = h / 2;
    const len = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
    return {
      x0: cx - dx * len, y0: cy - dy * len,
      x1: cx + dx * len, y1: cy + dy * len,
    };
  }

  function drawBackground(c, w, h) {
    const bg = state.bg;
    c.save();
    if (bg.mode === "solid") {
      c.fillStyle = bg.solid;
      c.fillRect(0, 0, w, h);
    } else if (bg.mode === "gradient") {
      const { x0, y0, x1, y1 } = getGradientCoords(bg.angle, w, h);
      const grad = c.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, bg.g1);
      grad.addColorStop(1, bg.g2);
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
    } else if (bg.mode === "pattern") {
      c.fillStyle = bg.patternBase;
      c.fillRect(0, 0, w, h);
      drawPattern(c, w, h, bg.pattern, bg.patternAccent);
    }
    c.restore();
  }

  function drawPattern(c, w, h, type, accent) {
    const scaleUnit = w / BASE_W; // keep pattern density consistent across export resolutions
    if (type === "none") return;

    if (type === "dots") {
      const spacing = 34 * scaleUnit;
      c.fillStyle = accent;
      for (let y = spacing / 2; y < h; y += spacing) {
        for (let x = spacing / 2; x < w; x += spacing) {
          c.beginPath();
          c.arc(x, y, 1.8 * scaleUnit, 0, Math.PI * 2);
          c.fill();
        }
      }
    } else if (type === "grid") {
      const spacing = 48 * scaleUnit;
      c.strokeStyle = hexToRgba(rgbToHexSafe(accent), 0.6);
      c.lineWidth = 1 * scaleUnit;
      for (let x = 0; x <= w; x += spacing) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
      }
      for (let y = 0; y <= h; y += spacing) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
      }
    } else if (type === "diagonal") {
      const spacing = 26 * scaleUnit;
      c.strokeStyle = accent;
      c.lineWidth = 2 * scaleUnit;
      c.save();
      c.beginPath();
      c.rect(0, 0, w, h);
      c.clip();
      for (let x = -h; x < w + h; x += spacing) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + h, h);
        c.stroke();
      }
      c.restore();
    } else if (type === "waves") {
      const spacing = 46 * scaleUnit;
      c.strokeStyle = accent;
      c.lineWidth = 2 * scaleUnit;
      for (let y = 0; y < h + spacing; y += spacing) {
        c.beginPath();
        for (let x = 0; x <= w; x += 6 * scaleUnit) {
          const yy = y + Math.sin((x / w) * Math.PI * 4) * 10 * scaleUnit;
          if (x === 0) c.moveTo(x, yy); else c.lineTo(x, yy);
        }
        c.stroke();
      }
    }
  }

  // accent colors are already hex from <input type=color>; helper kept for safety
  function rgbToHexSafe(hex) { return hex; }

  /* ---------------------------------------------------------
     Device bounding box (preserve aspect ratio within area)
     --------------------------------------------------------- */
  const DEVICE_RATIOS = {
    laptop: 1.56,      // w/h of bounding box (incl. base)
    desktop: 1.18,
    smartphone: 0.467,
    tablet: 0.74,
  };

  function getDeviceBBox(device, areaX, areaY, areaW, areaH) {
    const ratio = DEVICE_RATIOS[device];
    let w = areaW, h = w / ratio;
    if (h > areaH) { h = areaH; w = h * ratio; }
    const x = areaX + (areaW - w) / 2;
    const y = areaY + (areaH - h) / 2;
    return { x, y, w, h };
  }

  /* ---------------------------------------------------------
     Image placement inside a screen rect
     --------------------------------------------------------- */
  function drawImageInRect(c, img, rect, radius) {
    const { x, y, w, h } = rect;
    c.save();
    roundRectPath(c, x, y, w, h, radius);
    c.clip();

    // fallback placeholder if no image
    if (!img) {
      const grad = c.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, "#2b2e3a");
      grad.addColorStop(1, "#1a1c24");
      c.fillStyle = grad;
      c.fillRect(x, y, w, h);
      c.restore();
      return;
    }

    const iw = img.naturalWidth, ih = img.naturalHeight;
    const align = state.transform.align;
    const userScale = state.transform.scale / 100;

    let baseScale;
    if (align === "contain") baseScale = Math.min(w / iw, h / ih);
    else baseScale = Math.max(w / iw, h / ih); // cover + top

    const finalScale = baseScale * userScale;
    const drawW = iw * finalScale, drawH = ih * finalScale;

    const offX = (state.transform.posX / 100) * (w * 0.5);
    const offY = (state.transform.posY / 100) * (h * 0.5);

    let cx = x + w / 2 + offX;
    let cy;
    if (align === "top") {
      cy = y + drawH / 2 + offY;
    } else {
      cy = y + h / 2 + offY;
    }

    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    c.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    c.restore();

    // subtle inner shade for realism
    c.save();
    roundRectPath(c, x, y, w, h, radius);
    c.clip();
    const sheen = c.createLinearGradient(x, y, x, y + h);
    sheen.addColorStop(0, "rgba(255,255,255,0.05)");
    sheen.addColorStop(0.12, "rgba(255,255,255,0)");
    sheen.addColorStop(1, "rgba(0,0,0,0.05)");
    c.fillStyle = sheen;
    c.fillRect(x, y, w, h);
    c.restore();
  }

  /* ---------------------------------------------------------
     Device frame drawers — each returns the "screen rect"
     --------------------------------------------------------- */
  function drawLaptop(c, box) {
    const { x, y, w, h } = box;
    const frame = state.frameColor;
    const lidH = h * 0.83;
    const baseH = h - lidH;
    const r = w * 0.025;

    // Lid
    const lidGrad = c.createLinearGradient(x, y, x, y + lidH);
    lidGrad.addColorStop(0, lighten(frame, 18));
    lidGrad.addColorStop(0.08, frame);
    lidGrad.addColorStop(1, lighten(frame, -8));
    roundRectPath(c, x, y, w, lidH, r);
    c.fillStyle = lidGrad;
    c.fill();

    // camera notch
    c.fillStyle = "rgba(255,255,255,0.18)";
    c.beginPath();
    c.arc(x + w / 2, y + lidH * 0.035, w * 0.0035, 0, Math.PI * 2);
    c.fill();

    const bezelPad = w * 0.022;
    const screen = {
      x: x + bezelPad, y: y + bezelPad,
      w: w - bezelPad * 2, h: lidH - bezelPad * 1.6,
    };

    // base / keyboard deck
    const baseTopW = w * 1.0;
    const baseBottomW = w * 0.9;
    const bx0 = x + (w - baseTopW) / 2, bx1 = x + (w + baseTopW) / 2;
    const bx2 = x + (w + baseBottomW) / 2, bx3 = x + (w - baseBottomW) / 2;
    const baseGrad = c.createLinearGradient(x, y + lidH, x, y + h);
    baseGrad.addColorStop(0, lighten(frame, 6));
    baseGrad.addColorStop(1, lighten(frame, -14));
    c.beginPath();
    c.moveTo(bx0, y + lidH);
    c.lineTo(bx1, y + lidH);
    c.lineTo(bx2, y + h - baseH * 0.15);
    c.quadraticCurveTo(bx2 - (bx2-bx3)*0.02, y+h, bx2 - (bx2-bx3)*0.04, y + h);
    c.lineTo(bx3 + (bx2-bx3)*0.04, y + h);
    c.quadraticCurveTo(bx3 + (bx2-bx3)*0.02, y+h, bx3, y + h - baseH * 0.15);
    c.closePath();
    c.fillStyle = baseGrad;
    c.fill();

    // hinge groove
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.fillRect(x + w * 0.08, y + lidH - 1, w * 0.84, Math.max(1, h * 0.004));

    // trackpad hint
    c.fillStyle = "rgba(255,255,255,0.05)";
    const padW = w * 0.22, padH = baseH * 0.5;
    roundRectPath(c, x + w / 2 - padW / 2, y + h - baseH * 0.78, padW, padH, 6);
    c.fill();

    return { ...screen, radius: Math.max(2, r - bezelPad * 0.4) };
  }

  function drawDesktop(c, box) {
    const { x, y, w, h } = box;
    const frame = state.frameColor;
    const screenH = h * 0.72;
    const r = w * 0.02;

    const grad = c.createLinearGradient(x, y, x, y + screenH);
    grad.addColorStop(0, lighten(frame, 14));
    grad.addColorStop(1, lighten(frame, -8));
    roundRectPath(c, x, y, w, screenH, r);
    c.fillStyle = grad;
    c.fill();

    // thin camera bar
    c.fillStyle = "rgba(255,255,255,0.15)";
    c.beginPath();
    c.arc(x + w / 2, y + screenH * 0.03, w * 0.004, 0, Math.PI * 2);
    c.fill();

    const bezelPad = w * 0.016;
    const screen = {
      x: x + bezelPad, y: y + bezelPad,
      w: w - bezelPad * 2, h: screenH - bezelPad * 2,
    };

    // stand neck
    const neckW = w * 0.09, neckH = h * 0.14;
    const neckGrad = c.createLinearGradient(x + w/2 - neckW/2, y + screenH, x + w/2 + neckW/2, y + screenH + neckH);
    neckGrad.addColorStop(0, lighten(frame, -4));
    neckGrad.addColorStop(1, lighten(frame, -18));
    roundRectPath(c, x + w / 2 - neckW / 2, y + screenH - 4, neckW, neckH, 4);
    c.fillStyle = neckGrad;
    c.fill();

    // base plate
    const baseW = w * 0.34, baseH2 = h * 0.05;
    const baseY = y + screenH + neckH - 6;
    c.beginPath();
    c.ellipse(x + w / 2, baseY + baseH2 / 2, baseW / 2, baseH2, 0, 0, Math.PI * 2);
    const baseGrad = c.createLinearGradient(x, baseY, x, baseY + baseH2);
    baseGrad.addColorStop(0, lighten(frame, 10));
    baseGrad.addColorStop(1, lighten(frame, -16));
    c.fillStyle = baseGrad;
    c.fill();

    return { ...screen, radius: Math.max(2, r - bezelPad * 0.4) };
  }

  function drawSmartphone(c, box) {
    const { x, y, w, h } = box;
    const frame = state.frameColor;
    const r = w * 0.16;

    const grad = c.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, lighten(frame, 16));
    grad.addColorStop(0.5, frame);
    grad.addColorStop(1, lighten(frame, -10));
    roundRectPath(c, x, y, w, h, r);
    c.fillStyle = grad;
    c.fill();

    // side buttons
    c.fillStyle = lighten(frame, -20);
    c.fillRect(x - 2, y + h * 0.17, 2, h * 0.07);
    c.fillRect(x - 2, y + h * 0.27, 2, h * 0.11);
    c.fillRect(x + w, y + h * 0.2, 2, h * 0.1);

    const bezelPad = w * 0.05;
    const screenR = r - bezelPad * 0.6;
    const screen = {
      x: x + bezelPad, y: y + bezelPad,
      w: w - bezelPad * 2, h: h - bezelPad * 2,
    };

    // dynamic-island / notch drawn AFTER image (so we draw it later in compose step)
    box._notch = {
      x: x + w / 2 - w * 0.14, y: y + h * 0.018,
      w: w * 0.28, h: h * 0.016, r: h * 0.009,
      color: frame,
    };

    return { ...screen, radius: Math.max(2, screenR) };
  }

  function drawTablet(c, box) {
    const { x, y, w, h } = box;
    const frame = state.frameColor;
    const r = w * 0.07;

    const grad = c.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, lighten(frame, 14));
    grad.addColorStop(1, lighten(frame, -8));
    roundRectPath(c, x, y, w, h, r);
    c.fillStyle = grad;
    c.fill();

    // camera dot
    c.fillStyle = "rgba(255,255,255,0.18)";
    c.beginPath();
    c.arc(x + w / 2, y + h * 0.022, w * 0.006, 0, Math.PI * 2);
    c.fill();

    const bezelPad = w * 0.035;
    const screen = {
      x: x + bezelPad, y: y + bezelPad,
      w: w - bezelPad * 2, h: h - bezelPad * 2,
    };
    return { ...screen, radius: Math.max(2, r - bezelPad * 0.5) };
  }

  const DEVICE_DRAWERS = {
    laptop: drawLaptop,
    desktop: drawDesktop,
    smartphone: drawSmartphone,
    tablet: drawTablet,
  };

  /* ---------------------------------------------------------
     Full device render (frame + image), reusable for reflection
     --------------------------------------------------------- */
  function renderDeviceInto(c, box, withShadow) {
    c.save();
    if (withShadow && state.effects.shadow > 0) {
      const s = state.effects.shadow / 100;
      c.shadowColor = `rgba(0,0,0,${0.15 + s * 0.45})`;
      c.shadowBlur = 30 * s * (box.w / BASE_W) * 2.2;
      c.shadowOffsetY = 22 * s * (box.w / BASE_W) * 2.2;
    }
    const drawer = DEVICE_DRAWERS[state.device];
    const screenRect = drawer(c, box);
    c.restore(); // remove shadow before drawing image/content

    drawImageInRect(c, state.image, screenRect, state.effects.radius * (box.w / BASE_W) * 2.2);

    // notch overlay for phones, drawn after image so it sits above the screenshot
    if (state.device === "smartphone" && box._notch) {
      const n = box._notch;
      roundRectPath(c, n.x, n.y, n.w, n.h, n.r);
      c.fillStyle = lighten(n.color, -2);
      c.fill();
    }
  }

  /* ---------------------------------------------------------
     Main render pipeline
     --------------------------------------------------------- */
  function render(targetCtx, W, H) {
    targetCtx.clearRect(0, 0, W, H);
    drawBackground(targetCtx, W, H);

    const padding = state.effects.padding * (W / BASE_W);
    const areaX = padding, areaY = padding;
    const areaW = W - padding * 2, areaH = H - padding * 2;
    const box = getDeviceBBox(state.device, areaX, areaY, areaW, areaH);

    if (state.effects.reflection) {
      // render device to offscreen canvas for a clean reflection copy
      const off = document.createElement("canvas");
      off.width = Math.ceil(box.w);
      off.height = Math.ceil(box.h);
      const offCtx = off.getContext("2d");
      const offBox = { x: 0, y: 0, w: box.w, h: box.h };
      renderDeviceInto(offCtx, offBox, false);

      // draw reflection (flipped, faded) first, underneath
      targetCtx.save();
      targetCtx.translate(box.x, box.y + box.h);
      targetCtx.scale(1, -1);
      targetCtx.globalAlpha = 0.32;
      targetCtx.drawImage(off, 0, 0, box.w, box.h);
      targetCtx.globalAlpha = 1;
      // fade-out gradient mask
      targetCtx.globalCompositeOperation = "destination-out";
      const fade = targetCtx.createLinearGradient(0, 0, 0, box.h);
      fade.addColorStop(0, "rgba(0,0,0,0)");
      fade.addColorStop(0.75, "rgba(0,0,0,0.9)");
      fade.addColorStop(1, "rgba(0,0,0,1)");
      targetCtx.fillStyle = fade;
      targetCtx.fillRect(0, 0, box.w, box.h);
      targetCtx.restore();
    }

    renderDeviceInto(targetCtx, box, true);
  }

  function rerender() {
    render(ctx, canvas.width, canvas.height);
  }

  /* ---------------------------------------------------------
     Image upload handling
     --------------------------------------------------------- */
  function loadImageFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Please select an image file");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        state.image = img;
        uploadThumb.src = e.target.result;
        uploadThumb.hidden = false;
        uploadContent.hidden = true;
        replaceImgBtn.hidden = false;
        emptyHint.hidden = true;
        rerender();
        showToast("Image uploaded");
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  dropZone.addEventListener("click", () => fileInput.click());
  dropZone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); }
  });
  fileInput.addEventListener("change", (e) => {
    if (e.target.files[0]) loadImageFile(e.target.files[0]);
  });
  replaceImgBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    fileInput.click();
  });

  ["dragenter", "dragover"].forEach(evt => {
    dropZone.addEventListener(evt, (e) => {
      e.preventDefault(); e.stopPropagation();
      dropZone.classList.add("drag-over");
    });
  });
  ["dragleave", "drop"].forEach(evt => {
    dropZone.addEventListener(evt, (e) => {
      e.preventDefault(); e.stopPropagation();
      dropZone.classList.remove("drag-over");
    });
  });
  dropZone.addEventListener("drop", (e) => {
    const file = e.dataTransfer.files[0];
    if (file) loadImageFile(file);
  });

  // also allow dropping anywhere on the canvas stage
  const canvasWrap = $("#canvasWrap");
  ["dragenter", "dragover"].forEach(evt => canvasWrap.addEventListener(evt, (e) => e.preventDefault()));
  canvasWrap.addEventListener("drop", (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) loadImageFile(file);
  });

  /* ---------------------------------------------------------
     Device selector
     --------------------------------------------------------- */
  $all(".device-card").forEach(btn => {
    btn.addEventListener("click", () => {
      $all(".device-card").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.device = btn.dataset.device;
      rerender();
    });
  });

  /* ---------------------------------------------------------
     Frame color
     --------------------------------------------------------- */
  $all("#frameColorRow .swatch").forEach(btn => {
    btn.addEventListener("click", () => {
      $all("#frameColorRow .swatch").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.frameColor = btn.dataset.frame;
      rerender();
    });
  });

  /* ---------------------------------------------------------
     Background tabs
     --------------------------------------------------------- */
  $all("#bgTabs .tab").forEach(tab => {
    tab.addEventListener("click", () => {
      $all("#bgTabs .tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      const mode = tab.dataset.bgtab;
      state.bg.mode = mode;
      $all(".bg-pane").forEach(p => p.hidden = p.dataset.bgpane !== mode);
      rerender();
    });
  });

  // solid
  $all('[data-bgpane="solid"] .swatch').forEach(btn => {
    btn.addEventListener("click", () => {
      $all('[data-bgpane="solid"] .swatch').forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.bg.solid = btn.dataset.bg;
      $("#solidColorPicker").value = btn.dataset.bg;
      rerender();
    });
  });
  $("#solidColorPicker").addEventListener("input", (e) => {
    state.bg.solid = e.target.value;
    $all('[data-bgpane="solid"] .swatch').forEach(b => b.classList.remove("active"));
    rerender();
  });

  // gradient
  $all(".grad-swatch").forEach(btn => {
    btn.addEventListener("click", () => {
      $all(".grad-swatch").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.bg.g1 = btn.dataset.g1;
      state.bg.g2 = btn.dataset.g2;
      state.bg.angle = parseFloat(btn.dataset.angle);
      $("#gradColor1").value = state.bg.g1;
      $("#gradColor2").value = state.bg.g2;
      $("#gradAngle").value = state.bg.angle;
      $("#gradAngleVal").textContent = `${state.bg.angle}°`;
      rerender();
    });
  });
  $("#gradColor1").addEventListener("input", (e) => {
    state.bg.g1 = e.target.value; $all(".grad-swatch").forEach(b=>b.classList.remove("active")); rerender();
  });
  $("#gradColor2").addEventListener("input", (e) => {
    state.bg.g2 = e.target.value; $all(".grad-swatch").forEach(b=>b.classList.remove("active")); rerender();
  });
  $("#gradAngle").addEventListener("input", (e) => {
    state.bg.angle = parseFloat(e.target.value);
    $("#gradAngleVal").textContent = `${state.bg.angle}°`;
    rerender();
  });

  // pattern
  $all(".pattern-swatch").forEach(btn => {
    btn.addEventListener("click", () => {
      $all(".pattern-swatch").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.bg.pattern = btn.dataset.pattern;
      rerender();
    });
  });
  $("#patternBaseColor").addEventListener("input", (e) => { state.bg.patternBase = e.target.value; rerender(); });
  $("#patternAccentColor").addEventListener("input", (e) => { state.bg.patternAccent = e.target.value; rerender(); });

  /* ---------------------------------------------------------
     Transform controls
     --------------------------------------------------------- */
  $("#scaleRange").addEventListener("input", (e) => {
    state.transform.scale = parseFloat(e.target.value);
    $("#scaleVal").textContent = `${state.transform.scale}%`;
    rerender();
  });
  $("#posXRange").addEventListener("input", (e) => {
    state.transform.posX = parseFloat(e.target.value);
    $("#posXVal").textContent = state.transform.posX;
    rerender();
  });
  $("#posYRange").addEventListener("input", (e) => {
    state.transform.posY = parseFloat(e.target.value);
    $("#posYVal").textContent = state.transform.posY;
    rerender();
  });
  $("#alignSelect").addEventListener("change", (e) => {
    state.transform.align = e.target.value;
    rerender();
  });

  /* ---------------------------------------------------------
     Effects controls
     --------------------------------------------------------- */
  $("#radiusRange").addEventListener("input", (e) => {
    state.effects.radius = parseFloat(e.target.value);
    $("#radiusVal").textContent = `${state.effects.radius}px`;
    rerender();
  });
  $("#shadowRange").addEventListener("input", (e) => {
    state.effects.shadow = parseFloat(e.target.value);
    $("#shadowVal").textContent = `${state.effects.shadow}%`;
    rerender();
  });
  $("#paddingRange").addEventListener("input", (e) => {
    state.effects.padding = parseFloat(e.target.value);
    $("#paddingVal").textContent = `${state.effects.padding}px`;
    rerender();
  });
  $("#reflectionToggle").addEventListener("change", (e) => {
    state.effects.reflection = e.target.checked;
    rerender();
  });

  /* ---------------------------------------------------------
     Export format / quality / resolution
     --------------------------------------------------------- */
  $all("#formatTabs .tab").forEach(tab => {
    tab.addEventListener("click", () => {
      $all("#formatTabs .tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      state.exportFormat = tab.dataset.format;
      $("#qualityField").hidden = state.exportFormat !== "jpg";
    });
  });
  $("#qualityRange").addEventListener("input", (e) => {
    state.exportQuality = parseFloat(e.target.value);
    $("#qualityVal").textContent = `${state.exportQuality}%`;
  });
  $("#resSelect").addEventListener("change", (e) => {
    state.exportRes = parseFloat(e.target.value);
  });

  /* ---------------------------------------------------------
     Export action
     --------------------------------------------------------- */
  function doExport() {
    if (!state.image) {
      showToast("Upload an image first");
      return;
    }
    const res = state.exportRes;
    const W = Math.round(BASE_W * res), H = Math.round(BASE_H * res);
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = W;
    exportCanvas.height = H;
    const exportCtx = exportCanvas.getContext("2d");
    render(exportCtx, W, H);

    const format = state.exportFormat === "jpg" ? "image/jpeg" : "image/png";
    const quality = state.exportQuality / 100;

    exportCanvas.toBlob((blob) => {
      if (!blob) { showToast("Export failed"); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mockup-studio-${state.device}-${Date.now()}.${state.exportFormat === "jpg" ? "jpg" : "png"}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      showToast("Mockup exported");
    }, format, format === "image/jpeg" ? quality : undefined);
  }

  $("#exportBtn").addEventListener("click", doExport);
  $("#exportBtn2").addEventListener("click", doExport);

  /* ---------------------------------------------------------
     Theme toggle
     --------------------------------------------------------- */
  $("#themeToggle").addEventListener("click", () => {
    const body = document.body;
    const next = body.dataset.theme === "dark" ? "light" : "dark";
    body.dataset.theme = next;
    try { localStorage.setItem("mockupstudio-theme", next); } catch (_) {}
    rerender();
  });

  (function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem("mockupstudio-theme"); } catch (_) {}
    if (saved === "light" || saved === "dark") {
      document.body.dataset.theme = saved;
    } else {
      document.body.dataset.theme = "dark";
    }
  })();

  /* ---------------------------------------------------------
     Reset
     --------------------------------------------------------- */
  $("#resetBtn").addEventListener("click", () => {
    state.device = "laptop";
    state.frameColor = "#1b1d22";
    state.bg = { mode: "solid", solid: "#0f1115", g1: "#4f46e5", g2: "#06b6d4", angle: 135, pattern: "dots", patternBase: "#11131a", patternAccent: "#3a3f52" };
    state.transform = { scale: 100, posX: 0, posY: 0, align: "cover" };
    state.effects = { radius: 14, shadow: 55, padding: 90, reflection: false };

    $all(".device-card").forEach(b => b.classList.remove("active"));
    $('.device-card[data-device="laptop"]').classList.add("active");
    $all("#frameColorRow .swatch").forEach(b => b.classList.remove("active"));
    $('#frameColorRow .swatch[data-frame="#1b1d22"]').classList.add("active");
    $all("#bgTabs .tab").forEach(t => t.classList.remove("active"));
    $('#bgTabs .tab[data-bgtab="solid"]').classList.add("active");
    $all(".bg-pane").forEach(p => p.hidden = p.dataset.bgpane !== "solid");
    $all('[data-bgpane="solid"] .swatch').forEach(b => b.classList.remove("active"));
    $('[data-bgpane="solid"] .swatch[data-bg="#0f1115"]').classList.add("active");
    $("#solidColorPicker").value = "#0f1115";

    $("#scaleRange").value = 100; $("#scaleVal").textContent = "100%";
    $("#posXRange").value = 0; $("#posXVal").textContent = "0";
    $("#posYRange").value = 0; $("#posYVal").textContent = "0";
    $("#alignSelect").value = "cover";
    $("#radiusRange").value = 14; $("#radiusVal").textContent = "14px";
    $("#shadowRange").value = 55; $("#shadowVal").textContent = "55%";
    $("#paddingRange").value = 90; $("#paddingVal").textContent = "90px";
    $("#reflectionToggle").checked = false;

    rerender();
    showToast("Settings reset");
  });

  /* ---------------------------------------------------------
     Initial paint
     --------------------------------------------------------- */
  canvasDimsEl.textContent = `${BASE_W} × ${BASE_H}`;
  rerender();

})();
