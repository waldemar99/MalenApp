import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULTS } from "./lib/config.js";
import { toHexColor } from "./lib/color.js";
import { asStep } from "./lib/number.js";
import { drawGroupedPixelFields } from "./lib/render.js";

function loadImageFromUrl(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

export default function App() {
  const canvasRef = useRef(null);
  const objectUrlRef = useRef(null);
  const lastRenderStateRef = useRef(null);
  const selectedGroupIdsRef = useRef(new Set());

  const [currentImage, setCurrentImage] = useState(null);
  const [groupInfo, setGroupInfo] = useState("Gruppen: 0");
  const [clickInfo, setClickInfo] = useState("Feldfarbe: -");
  const [remainingGrayFields, setRemainingGrayFields] = useState(0);
  const [isPointerOverCanvas, setIsPointerOverCanvas] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });

  const [pixelSize, setPixelSize] = useState(DEFAULTS.pixelSize);
  const [rgbStep, setRgbStep] = useState(DEFAULTS.rgbStep);
  const [rStep, setRStep] = useState(DEFAULTS.rgbStep);
  const [gStep, setGStep] = useState(DEFAULTS.rgbStep);
  const [bStep, setBStep] = useState(DEFAULTS.rgbStep);
  const [contourMode, setContourMode] = useState("marching");
  const [isGrayscale, setIsGrayscale] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    canvas.width = DEFAULTS.canvasSize;
    canvas.height = DEFAULTS.canvasSize;
    canvas.style.width = `${DEFAULTS.canvasDisplaySize}px`;
    canvas.style.height = `${DEFAULTS.canvasDisplaySize}px`;
  }, []);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("2D-Context konnte nicht erstellt werden.");
    }

    ctx.imageSmoothingEnabled = false;

    if (!currentImage) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setGroupInfo("Gruppen: 0");
      setClickInfo("Feldfarbe: -");
      setRemainingGrayFields(0);
      lastRenderStateRef.current = null;
      selectedGroupIdsRef.current.clear();
      return;
    }

    const result = drawGroupedPixelFields({
      ctx,
      canvas,
      img: currentImage,
      pixelSize: asStep(pixelSize, DEFAULTS.pixelSize),
      rStep: asStep(rStep, DEFAULTS.rgbStep),
      gStep: asStep(gStep, DEFAULTS.rgbStep),
      bStep: asStep(bStep, DEFAULTS.rgbStep),
      contourMode,
      isGrayscale,
      selectedGroupIds: selectedGroupIdsRef.current,
    });

    setGroupInfo(result.groupInfoText);
    setRemainingGrayFields(result.remainingGrayFields);
    lastRenderStateRef.current = result.lastRenderState;
  }, [currentImage, pixelSize, rStep, gStep, bStep, contourMode, isGrayscale]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  useEffect(() => {
    let mounted = true;
    loadImageFromUrl("/dalle256.png")
      .then((img) => {
        if (mounted) {
          setCurrentImage(img);
        }
      })
      .catch(() => {
        if (mounted) {
          setGroupInfo("Gruppen: 0");
        }
      });

    return () => {
      mounted = false;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const onImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const nextObjectUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageFromUrl(nextObjectUrl);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      objectUrlRef.current = nextObjectUrl;
      selectedGroupIdsRef.current.clear();
      setClickInfo("Feldfarbe: -");
      setCurrentImage(img);
    } catch (error) {
      URL.revokeObjectURL(nextObjectUrl);
      console.error("Bild konnte nicht geladen oder verarbeitet werden:", error);
    }
  };

  const onRgbStepChange = (value) => {
    const next = asStep(value, DEFAULTS.rgbStep);
    setRgbStep(next);
    setRStep(next);
    setGStep(next);
    setBStep(next);
  };

  const syncRgbFromSingles = (nextR, nextG, nextB) => {
    if (nextR === nextG && nextG === nextB) {
      setRgbStep(nextR);
    }
  };

  const handleCanvasClick = (event) => {
    const canvas = canvasRef.current;
    const state = lastRenderStateRef.current;
    if (!canvas || !state) {
      setClickInfo("Feldfarbe: -");
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const canvasX = (event.clientX - rect.left) * scaleX;
    const canvasY = (event.clientY - rect.top) * scaleY;

    const insideX = canvasX >= state.offsetX && canvasX < state.offsetX + state.drawWidth;
    const insideY = canvasY >= state.offsetY && canvasY < state.offsetY + state.drawHeight;
    if (!insideX || !insideY) {
      selectedGroupIdsRef.current.clear();
      setClickInfo("Feldfarbe: -");
      renderCanvas();
      return;
    }

    const cellX = Math.floor((canvasX - state.offsetX) / state.cellW);
    const cellY = Math.floor((canvasY - state.offsetY) / state.cellH);
    if (cellX < 0 || cellY < 0 || cellX >= state.gridWidth || cellY >= state.gridHeight) {
      selectedGroupIdsRef.current.clear();
      setClickInfo("Feldfarbe: -");
      renderCanvas();
      return;
    }

    const selectedGroupId = state.groupIds[cellY * state.gridWidth + cellX];
    selectedGroupIdsRef.current.add(selectedGroupId);
    const color = state.groupColors[selectedGroupId];
    setClickInfo(`Feldfarbe (Original): rgb(${color.r}, ${color.g}, ${color.b}) | ${toHexColor(color.r, color.g, color.b)}`);
    renderCanvas();
  };

  const showCursorCounter = useMemo(
    () => isPointerOverCanvas && isGrayscale && Boolean(currentImage),
    [isPointerOverCanvas, isGrayscale, currentImage]
  );

  return (
    <>
      <div className="controls">
        <div className="row">
          <label htmlFor="imageUpload">Lokales Bild:</label>
          <input id="imageUpload" type="file" accept="image/*" onChange={onImageUpload} />
          <span></span>
        </div>

        <div className="row">
          <label htmlFor="pixelSize">Pixelgroesse</label>
          <input
            id="pixelSize"
            type="range"
            min="4"
            max="40"
            step="1"
            value={pixelSize}
            onChange={(e) => setPixelSize(asStep(e.target.value, DEFAULTS.pixelSize))}
          />
          <span>{pixelSize}</span>
        </div>

        <div className="row">
          <label htmlFor="rgbStep">RGB gemeinsam</label>
          <input
            id="rgbStep"
            type="range"
            min="4"
            max="128"
            step="1"
            value={rgbStep}
            onChange={(e) => onRgbStepChange(e.target.value)}
          />
          <span>{rgbStep}</span>
        </div>

        <div className="row">
          <label htmlFor="rStep">R-Toleranz</label>
          <input
            id="rStep"
            type="range"
            min="4"
            max="128"
            step="1"
            value={rStep}
            onChange={(e) => {
              const next = asStep(e.target.value, DEFAULTS.rgbStep);
              setRStep(next);
              syncRgbFromSingles(next, gStep, bStep);
            }}
          />
          <span>{rStep}</span>
        </div>

        <div className="row">
          <label htmlFor="gStep">G-Toleranz</label>
          <input
            id="gStep"
            type="range"
            min="4"
            max="128"
            step="1"
            value={gStep}
            onChange={(e) => {
              const next = asStep(e.target.value, DEFAULTS.rgbStep);
              setGStep(next);
              syncRgbFromSingles(rStep, next, bStep);
            }}
          />
          <span>{gStep}</span>
        </div>

        <div className="row">
          <label htmlFor="bStep">B-Toleranz</label>
          <input
            id="bStep"
            type="range"
            min="4"
            max="128"
            step="1"
            value={bStep}
            onChange={(e) => {
              const next = asStep(e.target.value, DEFAULTS.rgbStep);
              setBStep(next);
              syncRgbFromSingles(rStep, gStep, next);
            }}
          />
          <span>{bStep}</span>
        </div>

        <div className="row">
          <label htmlFor="contourMode">Konturmodus</label>
          <select id="contourMode" value={contourMode} onChange={(e) => setContourMode(e.target.value)}>
            <option value="marching">Marching Squares</option>
            <option value="raster">Raster</option>
          </select>
          <span></span>
        </div>

        <div className="row-checkbox">
          <label htmlFor="grayscaleToggle">Graustufen</label>
          <input
            id="grayscaleToggle"
            type="checkbox"
            checked={isGrayscale}
            onChange={(e) => setIsGrayscale(e.target.checked)}
          />
          <span></span>
        </div>
      </div>

      <canvas
        id="canvas"
        ref={canvasRef}
        onClick={handleCanvasClick}
        onMouseEnter={() => setIsPointerOverCanvas(true)}
        onMouseLeave={() => setIsPointerOverCanvas(false)}
        onMouseMove={(e) => setCursorPos({ x: e.clientX, y: e.clientY })}
      ></canvas>
      <div id="groupInfo">{groupInfo}</div>
      <div id="clickInfo">{clickInfo}</div>
      <div
        id="cursorCounter"
        style={{
          display: showCursorCounter ? "block" : "none",
          left: `${cursorPos.x + 12}px`,
          top: `${cursorPos.y - 18}px`,
        }}
      >
        {remainingGrayFields}
      </div>
    </>
  );
}

