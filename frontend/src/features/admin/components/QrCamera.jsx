import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { Button } from "../../../shared/ui/button.jsx";

export function QrCamera({ onRead, onStart }) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState("");
  const video = useRef(null);

  useEffect(() => {
    if (!active) return;
    const preview = video.current;
    let stream,
      timer,
      stopped = false;
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      preview.srcObject = null;
    };
    const close = () => {
      stop();
      setActive(false);
    };
    async function scan() {
      try {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (stopped) return stop();
        preview.srcObject = stream;
        await preview.play();
        while (!stopped) {
          const codes = await detector.detect(preview);
          if (stopped) return;
          if (codes.length) {
            const code = codes[0].rawValue?.trim();
            close();
            if (codes.length !== 1 || !code || code.length > 36) {
              setError("Show one FootPass ticket at a time or enter its code manually.");
            } else onRead(code);
            return;
          }
          await new Promise((resolve) => {
            timer = setTimeout(resolve, 220);
          });
        }
      } catch {
        if (stopped) return;
        close();
        setError("Camera unavailable. Check permissions or enter the code manually.");
      }
    }
    scan();
    window.addEventListener("pagehide", close);
    return () => {
      window.removeEventListener("pagehide", close);
      stop();
    };
  }, [active, onRead]);

  if (
    !window.isSecureContext ||
    !window.BarcodeDetector ||
    !navigator.mediaDevices?.getUserMedia
  )
    return null;
  return (
    <div className="grid gap-2">
      <Button
        type="button"
        secondary
        className="w-fit"
        onClick={() => {
          setError("");
          if (!active) onStart();
          setActive(!active);
        }}
      >
        <Camera aria-hidden="true" />
        {active ? "Stop camera" : "Scan with camera"}
      </Button>
      {active && (
        <>
          <video
            ref={video}
            muted
            playsInline
            aria-label="Ticket camera preview"
            className="aspect-video w-full rounded-control bg-ink object-contain"
          />
          <p role="status" className="text-meta text-ink-soft">
            Scanning one QR code. Confirm below to check in.
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
