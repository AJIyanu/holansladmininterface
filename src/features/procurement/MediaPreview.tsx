"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Download, Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ItemImage } from "./types";

const previewUrl = (id: string) => `/api/procurement/item-images/${id}/preview`;

export function MediaPreview({ media }: { media: ItemImage }) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const isVideo = media.mime_type.startsWith("video/");

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [media.id]);

  function reset() {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  function changeZoom(delta: number) {
    setZoom((current) => Math.min(4, Math.max(1, current + delta)));
    if (zoom + delta <= 1) setOffset({ x: 0, y: 0 });
  }

  return (
    <div className="space-y-3">
      <div
        className={`relative flex h-[min(65vh,34rem)] items-center justify-center overflow-hidden rounded-xl bg-black/90 ${!isVideo && zoom > 1 ? "cursor-grab" : ""}`}
        onPointerDown={(event) => {
          if (!isVideo && zoom > 1) {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, y: event.clientY };
          }
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const delta = {
            x: event.clientX - drag.current.x,
            y: event.clientY - drag.current.y,
          };
          drag.current = { x: event.clientX, y: event.clientY };
          setOffset((current) => ({
            x: current.x + delta.x,
            y: current.y + delta.y,
          }));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {isVideo ? (
          <video
            key={media.id}
            className="max-h-full max-w-full"
            controls
            playsInline
            preload="metadata"
            src={previewUrl(media.id)}
          >
            Your browser does not support video playback.
          </video>
        ) : (
          <Image
            src={previewUrl(media.id)}
            alt={media.caption || media.filename}
            width={1600}
            height={1200}
            unoptimized
            draggable={false}
            className="max-h-full max-w-full object-contain transition-transform"
            style={{
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
            }}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-medium">{media.filename}</p>
        <div className="flex items-center gap-1">
          {!isVideo && (
            <>
              <Button
                variant="outline"
                size="icon"
                aria-label="Zoom out"
                onClick={() => changeZoom(-0.5)}
                disabled={zoom <= 1}
              >
                <Minus className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Zoom in"
                onClick={() => changeZoom(0.5)}
                disabled={zoom >= 4}
              >
                <Plus className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Reset view"
                onClick={reset}
              >
                <RotateCcw className="size-4" />
              </Button>
            </>
          )}
          <Button asChild variant="outline" size="sm">
            <a
              href={`/api/procurement/item-images/${media.id}/download`}
              download
            >
              <Download className="size-4" /> Download
            </a>
          </Button>
        </div>
      </div>
      {!isVideo && zoom > 1 && (
        <p className="text-xs text-muted-foreground">Drag the image to pan.</p>
      )}
    </div>
  );
}
