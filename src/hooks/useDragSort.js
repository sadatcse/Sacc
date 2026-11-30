'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Drag-to-reorder for grids and lists that works with a mouse AND on touch screens (pointer events — the HTML5
 * drag & drop API doesn't work on phones).
 *   const { dragging, itemProps, handleProps } = useDragSort((from, to) => move(from, to));
 *   <li {...itemProps(i)}> … <button {...handleProps(i)}><FaGripVertical /></button> … </li>
 * With a mouse the whole item can be dragged; on touch only the handle (so the page still scrolls).
 * Near the top / bottom of the window the page scrolls while dragging.
 */
export default function useDragSort(move, { disabled = false } = {}) {
  const [dragging, setDragging] = useState(null);
  const current = useRef(null);
  const pointer = useRef({ y: 0 });
  const moveRef = useRef(move);
  useEffect(() => {
    moveRef.current = move;
  });

  // Edge scrolling while an item is held
  useEffect(() => {
    if (dragging === null) return undefined;
    const id = setInterval(() => {
      const { y } = pointer.current;
      if (y < 70) window.scrollBy(0, -14);
      else if (y > window.innerHeight - 70) window.scrollBy(0, 14);
    }, 16);
    return () => clearInterval(id);
  }, [dragging]);

  const stop = useCallback(() => {
    current.current = null;
    setDragging(null);
  }, []);

  const start = useCallback(
    (e, index) => {
      if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (e.target.closest('input, textarea, select, a, button:not([data-drag-handle])')) return;
      if (e.pointerType !== 'mouse' && !e.target.closest('[data-drag-handle]')) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      current.current = index;
      pointer.current = { y: e.clientY };
      setDragging(index);
    },
    [disabled]
  );

  const over = useCallback((e) => {
    if (current.current === null) return;
    pointer.current = { y: e.clientY };
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-sort-index]');
    if (!target) return;
    const to = Number(target.dataset.sortIndex);
    if (Number.isInteger(to) && to !== current.current) {
      moveRef.current(current.current, to);
      current.current = to;
      setDragging(to);
    }
  }, []);

  const itemProps = (index) => ({
    'data-sort-index': index,
    onPointerDown: (e) => start(e, index),
    onPointerMove: over,
    onPointerUp: stop,
    onPointerCancel: stop,
  });

  const handleProps = () => ({
    'data-drag-handle': true,
    type: 'button',
    'aria-label': 'Drag to move',
    title: 'Drag to move',
    style: { touchAction: 'none', cursor: 'grab' },
  });

  return { dragging, itemProps, handleProps };
}
