"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface HelpTipProps {
  /** Short heading shown at the top of the bubble */
  title?: string;
  children: React.ReactNode;
  /** Accessible label for the "?" button */
  label?: string;
}

const BUBBLE_WIDTH = 290;
const GAP = 8;

/**
 * Small "?" button. Hover (desktop) or tap (mobile) shows an explanation bubble.
 * The bubble is rendered in a portal with fixed positioning, so modal scroll
 * containers never clip it.
 */
export function HelpTip({ title, children, label = "Açıklama" }: HelpTipProps) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; above: boolean }>(
    { top: 0, left: 0, above: false }
  );
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const closeTimer = useRef<number | null>(null);

  const show = useCallback(() => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
    setOpen(true);
  }, []);

  // Small delay so the pointer can travel from the "?" into the bubble
  const hideSoon = useCallback(() => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 160);
  }, []);

  useEffect(
    () => () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    },
    []
  );

  const place = useCallback(() => {
    const btn = btnRef.current;
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(BUBBLE_WIDTH, vw - 16);
    let left = r.left + r.width / 2 - width / 2;
    left = Math.max(8, Math.min(left, vw - width - 8));
    const bubbleH = bubbleRef.current?.offsetHeight ?? 140;
    const above = r.bottom + GAP + bubbleH > vh && r.top - GAP - bubbleH > 0;
    const top = above ? r.top - GAP - bubbleH : r.bottom + GAP;
    setPos({ top, left, above });
  }, []);

  useEffect(() => {
    if (!open) return;
    place();
    // Re-measure once the bubble has rendered and has a real height
    const raf = requestAnimationFrame(place);
    const onScroll = () => place();
    window.addEventListener("resize", onScroll);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (!pinned) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || bubbleRef.current?.contains(t)) return;
      setPinned(false);
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setPinned(false);
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [pinned]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`help-tip ${open ? "help-tip--open" : ""}`}
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const next = !pinned;
          setPinned(next);
          if (next) show();
          else setOpen(false);
        }}
        onMouseEnter={show}
        onMouseLeave={() => {
          if (!pinned) hideSoon();
        }}
        onFocus={show}
        onBlur={() => {
          if (!pinned) hideSoon();
        }}
      >
        ?
      </button>
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={bubbleRef}
            role="tooltip"
            className={`help-bubble ${pos.above ? "help-bubble--above" : ""}`}
            style={{
              top: pos.top,
              left: pos.left,
              width: Math.min(BUBBLE_WIDTH, window.innerWidth - 16),
            }}
            onMouseEnter={show}
            onMouseLeave={() => {
              if (!pinned) hideSoon();
            }}
          >
            {title && <strong className="help-bubble__title">{title}</strong>}
            <div className="help-bubble__body">{children}</div>
          </div>,
          document.body
        )}
    </>
  );
}
