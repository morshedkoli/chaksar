'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LayoutBounds } from './treeLayout';

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2.6;
const FIT_MARGIN = 0.92;
const WHEEL_SENSITIVITY = 0.0016;
/** Screen distance kept between the trunk base and the container's bottom edge. */
const ROOT_BOTTOM_MARGIN = 96;

export interface Viewport {
  zoom: number;
  x: number;
  y: number;
}

/** World-space point that must stay pinned to the same screen spot through zoom. */
export interface RootAnchor {
  x: number;
  y: number;
}

interface UseTreeViewportResult {
  containerRef: React.RefObject<HTMLDivElement | null>;
  viewport: Viewport;
  isDragging: boolean;
  fitToBounds: () => void;
  zoomBy: (factor: number) => void;
  onPointerDown: (event: React.PointerEvent) => void;
}

/**
 * Pan/zoom for the tree canvas.
 *
 * The trunk base (`root`) is treated as the fixed point of every zoom: fitting
 * pins it to the bottom-centre of the container, and zooming — by button or by
 * wheel — always scales around its current screen position rather than the
 * cursor or the container's centre. Otherwise the trunk visibly drifts because
 * it sits at the bottom of the bounding box, not at its geometric centre.
 *
 * The wheel handler is attached natively with `{ passive: false }`; React's
 * synthetic wheel listener is passive, so calling preventDefault there is
 * ignored and logs an error on every scroll.
 */
export function useTreeViewport(bounds: LayoutBounds, root: RootAnchor): UseTreeViewportResult {
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport>({ zoom: 1, x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Kept in refs so native listeners never close over stale values. Synced in a
  // layout effect declared before the fit effect below, so ordering guarantees
  // the fit always reads the current bounds.
  const boundsRef = useRef(bounds);
  const rootRef = useRef(root);
  const viewportRef = useRef(viewport);

  useLayoutEffect(() => {
    boundsRef.current = bounds;
    rootRef.current = root;
    viewportRef.current = viewport;
  });

  const fitToBounds = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const { clientWidth, clientHeight } = container;
    if (!clientWidth || !clientHeight) return;

    const b = boundsRef.current;
    const r = rootRef.current;

    // How far the geometry reaches from the root in each direction — the
    // zoom has to shrink enough that every one of these fits its side of the
    // container, with the root itself anchored at the bottom-centre.
    const leftExtent = Math.max(1, r.x - b.minX);
    const rightExtent = Math.max(1, b.maxX - r.x);
    const topExtent = Math.max(1, r.y - b.minY);
    const bottomExtent = Math.max(1, b.maxY - r.y);

    const availLeft = clientWidth / 2;
    const availRight = clientWidth / 2;
    const availTop = clientHeight - ROOT_BOTTOM_MARGIN;
    const availBottom = ROOT_BOTTOM_MARGIN;

    const zoom = Math.min(
      MAX_ZOOM,
      Math.max(
        MIN_ZOOM,
        Math.min(
          availLeft / leftExtent,
          availRight / rightExtent,
          availTop / topExtent,
          availBottom / bottomExtent
        ) * FIT_MARGIN
      )
    );

    setViewport({
      zoom,
      x: clientWidth / 2 - r.x * zoom,
      y: clientHeight - ROOT_BOTTOM_MARGIN - r.y * zoom,
    });
  }, []);

  // Re-fit whenever the geometry actually changes. Depending on the bounds and
  // root values (not object identity) keeps this from firing on every render
  // while still guaranteeing the fit never runs against stale numbers.
  useLayoutEffect(() => {
    fitToBounds();
  }, [bounds.minX, bounds.minY, bounds.maxX, bounds.maxY, root.x, root.y, fitToBounds]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => fitToBounds());
    observer.observe(container);
    return () => observer.disconnect();
  }, [fitToBounds]);

  const zoomAt = useCallback((factor: number, originX: number, originY: number) => {
    setViewport((prev) => {
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, prev.zoom * factor));
      const ratio = zoom / prev.zoom;
      // Keep the point under the cursor pinned while scaling.
      return {
        zoom,
        x: originX - (originX - prev.x) * ratio,
        y: originY - (originY - prev.y) * ratio,
      };
    });
  }, []);

  // The root's current screen position — always the zoom anchor, so it never
  // drifts regardless of which control triggered the zoom.
  const rootScreenPosition = useCallback(() => {
    const v = viewportRef.current;
    const r = rootRef.current;
    return { x: r.x * v.zoom + v.x, y: r.y * v.zoom + v.y };
  }, []);

  const zoomBy = useCallback(
    (factor: number) => {
      const { x, y } = rootScreenPosition();
      zoomAt(factor, x, y);
    },
    [zoomAt, rootScreenPosition]
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const { x, y } = rootScreenPosition();
      zoomAt(Math.exp(-event.deltaY * WHEEL_SENSITIVITY), x, y);
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [zoomAt, rootScreenPosition]);

  const onPointerDown = useCallback((event: React.PointerEvent) => {
    // Let clicks on member controls through instead of starting a drag.
    if ((event.target as HTMLElement).closest('[data-tree-interactive]')) return;
    if (event.button !== 0) return;

    const startX = event.clientX;
    const startY = event.clientY;
    const origin = { x: viewportRef.current.x, y: viewportRef.current.y };

    setIsDragging(true);

    const handleMove = (move: PointerEvent) => {
      setViewport((prev) => ({
        ...prev,
        x: origin.x + (move.clientX - startX),
        y: origin.y + (move.clientY - startY),
      }));
    };

    const handleUp = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    // Tracking on window keeps the drag alive when the cursor leaves the canvas.
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  }, []);

  return { containerRef, viewport, isDragging, fitToBounds, zoomBy, onPointerDown };
}
