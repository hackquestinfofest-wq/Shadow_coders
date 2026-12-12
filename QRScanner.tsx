import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import type { ScannerInputSource } from "../types/awareness";

interface QRScannerProps {
  t: (key: string, fallback?: string) => string;
  onDecoded: (rawText: string, source: ScannerInputSource) => void;
  onResetAll: () => void;
  isChecking?: boolean;
}

const ALLOWED_IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "image/bmp",
]);

interface ActiveHtml5Qrcode {
  stop: () => Promise<void>;
  clear: () => void;
  scanFile: (imageFile: File, showImage?: boolean) => Promise<string>;
  isScanning?: boolean;
}

interface CameraDeviceOption {
  id: string;
  label: string;
}

interface NativeBarcodeDetector {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

function stopContainerMediaTracks(containerId: string): void {
  if (typeof document === "undefined") return;
  const container = document.getElementById(containerId);
  if (!container) return;
  const videos = container.querySelectorAll("video");
  videos.forEach((video) => {
    const stream = video.srcObject as MediaStream | null;
    if (stream && typeof stream.getTracks === "function") {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
    }
    video.srcObject = null;
  });
}

async function decodeImageSource(file: File): Promise<ImageBitmap | null> {
  if (typeof document === "undefined" || typeof createImageBitmap !== "function") {
    return null;
  }
  try {
    const bitmap = await createImageBitmap(file);
    if (bitmap.width < 12 || bitmap.height < 12 || bitmap.width * bitmap.height > 28_000_000) {
      bitmap.close();
      return null;
    }
    return bitmap;
  } catch {
    return null;
  }
}

async function tryNativeBarcodeDetector(
  bitmap: ImageBitmap,
  canvases: HTMLCanvasElement[]
): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const DetectorCtor = (
    window as unknown as {
      BarcodeDetector?: new (opts?: { formats?: string[] }) => NativeBarcodeDetector;
    }
  ).BarcodeDetector;
  if (!DetectorCtor) return null;
  try {
    const detector = new DetectorCtor({ formats: ["qr_code"] });
    const directHits = await detector.detect(bitmap);
    const directText = directHits.find((h) => h.rawValue?.trim())?.rawValue?.trim();
    if (directText) return directText;

    for (const canvas of canvases) {
      const hits = await detector.detect(canvas);
      const val = hits.find((h) => h.rawValue?.trim())?.rawValue?.trim();
      if (val) return val;
    }
  } catch {
    // Fallback cleanly to html5-qrcode ZXing file decoder
  }
  return null;
}

function buildPreprocessedCanvases(bitmap: ImageBitmap): HTMLCanvasElement[] {
  const { width, height } = bitmap;
  const canvases: HTMLCanvasElement[] = [];

  const drawCropped = (
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    invert = false,
    maxDim = 1400
  ) => {
    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const dw = Math.max(16, Math.round(sw * scale));
    const dh = Math.max(16, Math.round(sh * scale));
    const padding = Math.max(12, Math.round(Math.max(dw, dh) * 0.08));

    const canvas = document.createElement("canvas");
    canvas.width = dw + padding * 2;
    canvas.height = dh + padding * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (invert) {
      ctx.filter = "grayscale(100%) contrast(160%) invert(100%)";
    }
    ctx.drawImage(bitmap, sx, sy, sw, sh, padding, padding, dw, dh);
    ctx.filter = "none";
    canvases.push(canvas);
  };

  // 1. Full image flattened onto white quiet zone (normalized size helps high-DPI screenshots)
  drawCropped(0, 0, width, height, false, 1400);
  // 2. Inverted grayscale pass for white-on-dark-mode QR screenshots
  drawCropped(0, 0, width, height, true, 1200);

  // 3. Payment screenshot crops (center, upper-center, lower-center)
  if (height > width * 1.15 || width > height * 1.15 || Math.max(width, height) >= 640) {
    const side = Math.round(Math.min(width, height) * 0.78);
    const cx = Math.max(0, Math.round((width - side) / 2));
    const cy = Math.max(0, Math.round((height - side) / 2));
    drawCropped(cx, cy, side, side, false, 1200);

    if (height > width * 1.25) {
      const upperY = Math.max(0, Math.round(height * 0.14));
      drawCropped(cx, upperY, side, Math.min(side, height - upperY), false, 1200);
      const lowerY = Math.max(0, Math.round(height * 0.34));
      drawCropped(cx, lowerY, side, Math.min(side, height - lowerY), false, 1200);
    }
  }

  return canvases;
}

async function canvasesToPngFiles(canvases: HTMLCanvasElement[]): Promise<File[]> {
  const files: File[] = [];
  for (let i = 0; i < canvases.length; i++) {
    const canvas = canvases[i];
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    if (blob) {
      files.push(new File([blob], `qr-candidate-${i}.png`, { type: "image/png" }));
    }
  }
  return files;
}

export function QRScanner({
  t,
  onDecoded,
  onResetAll,
  isChecking = false,
}: QRScannerProps) {
  const uniqueId = useId().replace(/:/g, "");
  const cameraContainerId = `shield-qr-camera-${uniqueId}`;
  const fileDecoderContainerId = `shield-qr-file-${uniqueId}`;

  const scannerRef = useRef<ActiveHtml5Qrcode | null>(null);
  const startPromiseRef = useRef<Promise<void> | null>(null);
  const operationRef = useRef(0);
  const fileBusyRef = useRef(false);
  const stopPromiseRef = useRef<Promise<void> | null>(null);
  const scanHandledRef = useRef(false);
  const isMountedRef = useRef(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<"idle" | "starting" | "scanning">("idle");
  const [statusMessage, setStatusMessage] = useState<string>(t("scanner.statusIdle"));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [pastedLink, setPastedLink] = useState("");
  const [manualUpi, setManualUpi] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isDecodingFile, setIsDecodingFile] = useState(false);
  const [availableCameras, setAvailableCameras] = useState<CameraDeviceOption[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");

  const stopCameraStream = async (announce = false) => {
    operationRef.current += 1;
    if (stopPromiseRef.current) {
      await stopPromiseRef.current;
      return;
    }

    const doStop = async () => {
      await startPromiseRef.current?.catch(() => {});
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        try {
          await instance.stop();
        } catch {
          // already stopped or not running
        }
        try {
          instance.clear();
        } catch {
          // ignore clear errors after unmount
        }
      }
      stopContainerMediaTracks(cameraContainerId);
      if (isMountedRef.current) {
        setCameraState("idle");
        if (announce) {
          setStatusMessage(t("scanner.statusStopped"));
        }
      }
    };

    stopPromiseRef.current = doStop().finally(() => {
      stopPromiseRef.current = null;
    });
    await stopPromiseRef.current;
  };

  useEffect(() => {
    isMountedRef.current = true;
    const handlePageHide = () => {
      void stopCameraStream(false);
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      isMountedRef.current = false;
      window.removeEventListener("pagehide", handlePageHide);
      void stopCameraStream(false);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleStartCamera = async (overrideCameraId?: string) => {
    setErrorMessage(null);
    if (cameraState !== "idle" || isChecking || stopPromiseRef.current || startPromiseRef.current || scannerRef.current || fileBusyRef.current) return;
    const operation = ++operationRef.current;
    if (!window.isSecureContext) {
      setErrorMessage("Camera access requires HTTPS or localhost. Use http://localhost:3000 on this computer, or HTTPS on a phone. You can upload an image instead.");
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function"
    ) {
      setErrorMessage(t("scanner.errorCameraGeneric"));
      return;
    }

    scanHandledRef.current = false;
    setCameraState("starting");
    setStatusMessage(t("scanner.statusStarting"));

    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
      if (!isMountedRef.current || operation !== operationRef.current) return;

      const html5QrCode = new Html5Qrcode(cameraContainerId, {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        useBarCodeDetectorIfSupported: true,
        verbose: false,
      });
      scannerRef.current = html5QrCode as unknown as ActiveHtml5Qrcode;

      const onSuccess = (decodedText: string) => {
        const clean = decodedText.trim();
        if (!clean || scanHandledRef.current || operation !== operationRef.current || !isMountedRef.current) return;
        scanHandledRef.current = true;
        void stopCameraStream(false);
        if (isMountedRef.current) {
          setStatusMessage(t("scanner.statusIdle"));
          onDecoded(decodedText, "camera");
        }
      };

      const scanConfig = { fps: 12, disableFlip: false };
      const targetDeviceId = overrideCameraId || selectedCameraId;

      const start = async () => {
        if (targetDeviceId) {
          await html5QrCode.start(
            targetDeviceId,
            scanConfig,
            onSuccess,
            () => {
              // ignore frame-level decode misses
            }
          );
          return;
        }

        try {
          await html5QrCode.start(
            { facingMode: "environment" },
            scanConfig,
            onSuccess,
            () => {
              // ignore frame-level decode misses
            }
          );
        } catch (primaryErr: unknown) {
          const primaryText =
            primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
          if (/NotAllowedError|Permission|denied/i.test(primaryText)) {
            throw primaryErr;
          }
          if (operation !== operationRef.current || !isMountedRef.current) return;
          const cameras = await Html5Qrcode.getCameras();
          if (!cameras || cameras.length === 0) {
            throw new Error("NO_CAMERA");
          }
          const rear = cameras.find((c) => /back|rear|environment/i.test(c.label));
          const chosen = rear || cameras[0];
          if (isMountedRef.current) {
            setAvailableCameras(cameras.map((c, idx) => ({ id: c.id, label: c.label || `Camera ${idx + 1}` })));
            setSelectedCameraId(chosen.id);
          }
          await html5QrCode.start(
            chosen.id,
            scanConfig,
            onSuccess,
            () => {
              // ignore frame-level decode misses
            }
          );
        }
      };
      startPromiseRef.current = start();
      try { await startPromiseRef.current; } finally { startPromiseRef.current = null; }
      if (!isMountedRef.current || operation !== operationRef.current) {
        await stopCameraStream(false);
        return;
      }

      // Refresh camera list after permission is active so users can switch webcams/front/back cameras
      void Html5Qrcode.getCameras()
        .then((cams) => {
          if (!isMountedRef.current || !Array.isArray(cams) || cams.length === 0) return;
          setAvailableCameras(
            cams.map((c, idx) => ({ id: c.id, label: c.label || `Camera ${idx + 1}` }))
          );
          if (!targetDeviceId) {
            const rear = cams.find((c) => /back|rear|environment/i.test(c.label));
            setSelectedCameraId((rear || cams[0]).id);
          }
        })
        .catch(() => {});

      setCameraState("scanning");
      setStatusMessage(t("scanner.statusScanning"));
    } catch (err: unknown) {
      await stopCameraStream(false);
      if (!isMountedRef.current) return;
      const errText = err instanceof Error ? err.message : String(err);
      if (/NotAllowedError|Permission|denied/i.test(errText)) {
        setErrorMessage(t("scanner.errorCameraDenied"));
      } else if (/NO_CAMERA|NotFoundError|no camera|Found no/i.test(errText)) {
        setErrorMessage(t("scanner.errorNoCamera"));
      } else if (/NotReadableError|TrackStartError|busy|in use/i.test(errText)) {
        setErrorMessage(
          t(
            "scanner.errorCameraBusy",
            "Camera appears busy in another app or tab. Close other video apps or upload a QR image below."
          )
        );
      } else {
        setErrorMessage(t("scanner.errorCameraGeneric"));
      }
      setStatusMessage(t("scanner.statusIdle"));
    }
  };

  const handleSwitchCamera = async (nextCameraId: string) => {
    setSelectedCameraId(nextCameraId);
    if (cameraState !== "idle") {
      await stopCameraStream(false);
      await handleStartCamera(nextCameraId);
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || fileBusyRef.current || isChecking) return;
    fileBusyRef.current = true;

    setErrorMessage(null);
    await stopCameraStream(false);
    const operation = operationRef.current;
    fileBusyRef.current = false;

    if (
      (file.type && !ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) ||
      (!file.type && !/\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name))
    ) {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      setUploadedFileName(null);
      setErrorMessage(t("scanner.errorUnsupportedFile"));
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      setUploadedFileName(null);
      setErrorMessage("Choose an image smaller than 10 MB.");
      return;
    }

    if (file.size === 0) {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      setUploadedFileName(null);
      setErrorMessage(t("scanner.errorUnreadableQr"));
      return;
    }

    fileBusyRef.current = true;
    setIsDecodingFile(true);
    setStatusMessage(t("scanner.statusDecodingFile"));

    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await decodeImageSource(file);
      if (!isMountedRef.current || operation !== operationRef.current) return;

      if (!bitmap && typeof createImageBitmap === "function") {
        // Invalid or corrupted image file — clear any stale preview rather than showing a broken icon
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
          setPreviewUrl(null);
        }
        setUploadedFileName(null);
        setStatusMessage(t("scanner.statusIdle"));
        setErrorMessage(t("scanner.errorUnreadableQr"));
        return;
      }

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      const nextUrl = URL.createObjectURL(file);
      setPreviewUrl(nextUrl);
      setUploadedFileName(file.name);

      const canvases = bitmap ? buildPreprocessedCanvases(bitmap) : [];
      let decodedText: string | null = bitmap
        ? await tryNativeBarcodeDetector(bitmap, canvases)
        : null;

      if (!decodedText) {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
        if (!isMountedRef.current || operation !== operationRef.current) return;

        const fileDecoder = new Html5Qrcode(fileDecoderContainerId, {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          useBarCodeDetectorIfSupported: true,
          verbose: false,
        });

        const scanCandidate = async (candidate: File): Promise<string | null> => {
          try {
            return await fileDecoder.scanFile(candidate, false);
          } catch {
            return null;
          }
        };

        try {
          decodedText = await scanCandidate(file);

          if (!decodedText && canvases.length > 0) {
            const fallbackFiles = await canvasesToPngFiles(canvases);
            for (const candidate of fallbackFiles) {
              decodedText = await scanCandidate(candidate);
              if (decodedText) break;
            }
          }
        } finally {
          try {
            fileDecoder.clear();
          } catch {
            // ignore
          }
        }
      }

      if (!isMountedRef.current || operation !== operationRef.current) return;

      if (decodedText) {
        setStatusMessage(t("scanner.statusIdle"));
        onDecoded(decodedText, "image");
      } else {
        setStatusMessage(t("scanner.statusIdle"));
        setErrorMessage(t("scanner.errorUnreadableQr"));
      }
    } catch {
      if (isMountedRef.current) {
        setStatusMessage(t("scanner.statusIdle"));
        setErrorMessage(t("scanner.errorUnreadableQr"));
      }
    } finally {
      bitmap?.close();
      fileBusyRef.current = false;
      if (isMountedRef.current) {
        setIsDecodingFile(false);
      }
    }
  };

  const handlePasteSubmit = () => {
    if (isChecking) return;
    setErrorMessage(null);
    const val = pastedLink.trim();
    if (!val) {
      setErrorMessage(t("scanner.errorEmpty"));
      return;
    }
    onDecoded(val, "link");
  };

  const handleManualSubmit = () => {
    if (isChecking) return;
    setErrorMessage(null);
    const val = manualUpi.trim();
    if (!val) {
      setErrorMessage(t("scanner.errorEmpty"));
      return;
    }
    onDecoded(val, "manual");
  };

  const handleInputKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    handler: () => void
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handler();
    }
  };

  const handleLoadSample = () => {
    if (isChecking) return;
    const sample = "upi://pay?pa=demo@bank&pn=Refund%20Desk&am=15000&cu=INR&tn=Bill%20Refund";
    setPastedLink(sample);
    setErrorMessage(null);
    onDecoded(sample, "link");
  };

  const handleReset = async () => {
    await stopCameraStream(false);
    setPastedLink("");
    setManualUpi("");
    setErrorMessage(null);
    setUploadedFileName(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setStatusMessage(t("scanner.statusIdle"));
    onResetAll();
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Hidden offscreen decoder element for file/screenshot scanning */}
      <div id={fileDecoderContainerId} className="hidden" aria-hidden="true" />

      {/* Camera Preview & Primary Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-on-surface">
              {t("scanner.cameraPreviewLabel")}
            </span>
            <div className="flex items-center gap-2">
              {availableCameras.length > 1 && (
                <select
                  aria-label="Select camera device"
                  value={selectedCameraId}
                  disabled={cameraState === "starting" || isDecodingFile}
                  onChange={(e) => void handleSwitchCamera(e.target.value)}
                  className="px-2 py-1 rounded-[8px] border border-border bg-surface text-[12px] text-on-surface max-w-[180px]"
                >
                  {availableCameras.map((cam) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label}
                    </option>
                  ))}
                </select>
              )}
              <span className="text-[12px] font-medium text-accent">
                {cameraState === "scanning"
                  ? "Active"
                  : cameraState === "starting"
                  ? "Starting..."
                  : isDecodingFile
                  ? "Decoding..."
                  : "Standby"}
              </span>
            </div>
          </div>

          <div className="relative rounded-[12px] border border-border bg-background min-h-[240px] flex flex-col items-center justify-center overflow-hidden p-4 text-center">
            <div id={cameraContainerId} className="w-full max-w-[340px]" />
            {cameraState === "idle" && !previewUrl && (
              <div className="flex flex-col items-center gap-2 py-6">
                <span
                  className="material-symbols-outlined text-accent text-[36px]"
                  aria-hidden="true"
                >
                  qr_code_scanner
                </span>
                <p className="text-[13px] text-secondary-text max-w-xs">
                  {t("scanner.permissionHint")}
                </p>
              </div>
            )}
            {cameraState === "idle" && previewUrl && (
              <div className="flex flex-col items-center gap-2 py-2">
                <img
                  src={previewUrl}
                  alt={uploadedFileName || "Uploaded QR preview"}
                  onError={() => {
                    if (previewUrl) URL.revokeObjectURL(previewUrl);
                    setPreviewUrl(null);
                    setUploadedFileName(null);
                    setErrorMessage(t("scanner.errorUnreadableQr"));
                  }}
                  className="max-h-44 rounded-[8px] border border-border object-contain bg-surface p-1"
                />
                {uploadedFileName && (
                  <span className="text-[12px] text-secondary-text">{uploadedFileName}</span>
                )}
              </div>
            )}
          </div>

          <p className="text-[12px] text-secondary-text" aria-live="polite">
            {statusMessage}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            {cameraState === "idle" ? (
              <button
                type="button"
                onClick={() => void handleStartCamera()}
                disabled={isChecking || isDecodingFile}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] bg-primary text-on-primary text-[13px] font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  photo_camera
                </span>
                <span>{t("scanner.startCamera")}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void stopCameraStream(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] bg-error text-on-error text-[13px] font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  stop_circle
                </span>
                <span>{t("scanner.stopCamera")}</span>
              </button>
            )}

            <button
              type="button"
              disabled={isDecodingFile}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] border border-border bg-surface text-on-surface text-[13px] font-medium hover:bg-surface-subtle disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                upload_file
              </span>
              <span>{t("scanner.uploadImage")}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
              aria-label={t("scanner.uploadImage")}
              onChange={handleFileUpload}
              className="sr-only"
            />

            <button
              type="button"
              onClick={() => void handleReset()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[8px] border border-border bg-background text-[13px] font-medium text-secondary-text hover:text-on-surface cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                restart_alt
              </span>
              <span>{t("scanner.reset")}</span>
            </button>
          </div>
        </div>

        {/* Paste UPI Link & Manual UPI ID Entry */}
        <div className="lg:col-span-6 flex flex-col gap-4 bg-background border border-border rounded-[12px] p-5">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="shield-paste-upi-link"
              className="text-[13px] font-medium text-on-surface"
            >
              {t("scanner.pasteLabel")}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="shield-paste-upi-link"
                type="text"
                value={pastedLink}
                onChange={(e) => setPastedLink(e.target.value)}
                onKeyDown={(e) => handleInputKeyDown(e, handlePasteSubmit)}
                placeholder="upi://pay?pa=demo@bank&pn=Refund%20Desk&am=15000&cu=INR"
                className="flex-1 px-3 py-2.5 rounded-[8px] border border-border bg-surface font-mono text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
              />
              <button
                type="button"
                disabled={isChecking}
                onClick={handlePasteSubmit}
                className="px-4 py-2.5 rounded-[8px] bg-accent text-on-accent text-[13px] font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {isChecking ? "Checking..." : t("scanner.pasteBtn")}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-2 border-t border-border">
            <label
              htmlFor="shield-manual-upi-id"
              className="text-[13px] font-medium text-on-surface"
            >
              {t("scanner.manualLabel")}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="shield-manual-upi-id"
                type="text"
                value={manualUpi}
                onChange={(e) => setManualUpi(e.target.value)}
                onKeyDown={(e) => handleInputKeyDown(e, handleManualSubmit)}
                placeholder="demo@bank"
                className="flex-1 px-3 py-2.5 rounded-[8px] border border-border bg-surface font-mono text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-accent"
              />
              <button
                type="button"
                disabled={isChecking}
                onClick={handleManualSubmit}
                className="px-4 py-2.5 rounded-[8px] border border-border bg-surface text-on-surface text-[13px] font-medium hover:bg-surface-subtle disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {t("scanner.manualBtn")}
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={isChecking}
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-accent hover:underline disabled:opacity-60 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                science
              </span>
              <span>{t("scanner.loadSample")}</span>
            </button>
            <span className="text-[12px] text-secondary-text">
              Local decoding only — never opens payment apps
            </span>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-[12px] bg-error-light border border-error flex items-start gap-2.5 text-[13px] text-error font-medium"
        >
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
            error
          </span>
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
