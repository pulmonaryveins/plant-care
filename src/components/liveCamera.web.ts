import { useCallback, useEffect, useRef, useState } from 'react';

/** 'denied' = the user or iOS blocked camera access; 'unavailable' = no camera API or no camera. */
export type LiveStatus = 'starting' | 'live' | 'denied' | 'unavailable';

/**
 * Live back-camera preview for the browser (getUserMedia; needs HTTPS, which Vercel and localhost give).
 * `attach` goes on a <video> element; `capture` grabs the current frame as a JPEG blob URL.
 * If the camera is blocked or missing, status becomes 'unavailable' and the caller falls back to the
 * iPhone camera sheet (image picker).
 */
/** iPhone Safari does not always honor autoPlay for a camera stream; start it explicitly. */
function start(el: HTMLVideoElement, s: MediaStream) {
  if (el.srcObject !== s) el.srcObject = s;
  el.play().catch(() => {});
}

export function useLiveCamera(enabled: boolean) {
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<LiveStatus>('starting');

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      queueMicrotask(() => live && setStatus('unavailable'));
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
      .then((s) => {
        if (!live) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.current = s;
        if (video.current) start(video.current, s);
        setStatus('live');
      })
      .catch((e: unknown) => live && setStatus(e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'denied' : 'unavailable'));
    return () => {
      live = false;
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
    };
  }, [enabled]);

  const attach = useCallback((el: HTMLVideoElement | null) => {
    video.current = el;
    if (el && stream.current) start(el, stream.current);
  }, []);

  const capture = useCallback(async (): Promise<string | null> => {
    const v = video.current;
    if (!v || !v.videoWidth) return null;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d')!.drawImage(v, 0, 0);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
    return blob ? URL.createObjectURL(blob) : null;
  }, []);

  return { attach, capture, status };
}
