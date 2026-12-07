'use client';

import { useRef, useState } from 'react';
import { swipeIntent, SWIPE_THRESHOLD } from '../lib/swipe.js';

// Keep vertical touch scrolling native; capture only after horizontal intent.
export default function SwipeSurface({ as: Tag = 'div', direction = 1, onSwipe, children, className = '', allowButton = false, elementRef, ...props }) {
  const gesture = useRef(null);
  const suppressClick = useRef(0);
  const [offset, setOffset] = useState(0);
  function finish(event, cancelled) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    gesture.current = null;
    setOffset(0);
    if (current.mode === 'swipe') {
      suppressClick.current = Date.now() + 350;
      if (!cancelled && current.distance >= SWIPE_THRESHOLD) onSwipe?.();
    }
  }
  return <Tag ref={elementRef} {...props} className={`${className} swipe-surface`} style={{ '--swipe-offset': `${offset}px` }}
    onPointerDown={(event) => {
      if (!onSwipe || !event.isPrimary || event.button !== 0 || gesture.current) return;
      if (event.target.closest(allowButton ? '[data-no-swipe],a,input,textarea,audio,video' : 'a,button,input,textarea,audio,video,label')) return;
      gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, mode: 'pending', distance: 0 };
    }}
    onPointerMove={(event) => {
      const current = gesture.current;
      if (!current || current.id !== event.pointerId || current.mode === 'scroll') return;
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      if (current.mode === 'pending') {
        current.mode = swipeIntent(dx, dy, direction);
        if (current.mode === 'swipe') event.currentTarget.setPointerCapture(event.pointerId);
      }
      if (current.mode === 'swipe') {
        current.distance = Math.max(0, dx * direction);
        setOffset(direction * Math.min(80, current.distance));
      }
    }}
    onPointerUp={(event) => finish(event, false)} onPointerCancel={(event) => finish(event, true)}
    onLostPointerCapture={(event) => finish(event, true)}
    onClickCapture={(event) => {
      if (Date.now() < suppressClick.current) { event.preventDefault(); event.stopPropagation(); }
    }}>
    {children}
  </Tag>;
}
