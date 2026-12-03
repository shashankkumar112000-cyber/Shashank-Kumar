import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import type { HomeFeatureId } from '../types/vaani';
import { ordersEqual, reorderDashboardOrder } from '../services/dashboardLayout';

interface PendingSession {
  id: HomeFeatureId;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  rect: DOMRect;
  isHandle: boolean;
}

export interface ActiveDragOverlay {
  id: HomeFeatureId;
  left: number;
  top: number;
  width: number;
  height: number;
}

interface UseDashboardDragAndDropOptions {
  orderedIds: HomeFeatureId[];
  onCommitOrder: (nextOrder: HomeFeatureId[]) => void;
}

const TOUCH_HOLD_DELAY_MS = 450;
const TOUCH_MOVE_CANCEL_PX = 8;
const MOUSE_DRAG_THRESHOLD_PX = 6;
const MOUSE_HANDLE_THRESHOLD_PX = 3;
const SWAP_COOLDOWN_MS = 150;

export function useDashboardDragAndDrop({
  orderedIds,
  onCommitOrder,
}: UseDashboardDragAndDropOptions) {
  const [activeDragId, setActiveDragId] = useState<HomeFeatureId | null>(null);
  const [hoverTargetId, setHoverTargetId] = useState<HomeFeatureId | null>(null);
  const [dragOverlay, setDragOverlay] = useState<ActiveDragOverlay | null>(null);
  const [liveOrder, setLiveOrder] = useState<HomeFeatureId[] | null>(null);

  const cardElementsRef = useRef<Map<HomeFeatureId, HTMLElement>>(new Map());
  const pendingRef = useRef<PendingSession | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const activeIdRef = useRef<HomeFeatureId | null>(null);
  const liveOrderRef = useRef<HomeFeatureId[]>(orderedIds);
  const startOrderRef = useRef<HomeFeatureId[]>(orderedIds);
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastSwapAtRef = useRef<number>(0);
  const justDraggedUntilRef = useRef<number>(0);
  const onCommitOrderRef = useRef(onCommitOrder);
  onCommitOrderRef.current = onCommitOrder;

  if (!activeIdRef.current) {
    liveOrderRef.current = orderedIds;
  }

  const registerCardRef = useCallback(
    (id: HomeFeatureId) => (el: HTMLElement | null) => {
      if (el) {
        cardElementsRef.current.set(id, el);
      } else {
        cardElementsRef.current.delete(id);
      }
    },
    []
  );

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const findHitCardId = useCallback(
    (clientX: number, clientY: number, currentActiveId: HomeFeatureId): HomeFeatureId | null => {
      for (const [id, el] of cardElementsRef.current.entries()) {
        if (id === currentActiveId) continue;
        const rect = el.getBoundingClientRect();
        if (
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        ) {
          return id;
        }
      }
      return null;
    },
    []
  );

  const activateDrag = useCallback((session: PendingSession, clientX: number, clientY: number) => {
    clearHoldTimer();
    activeIdRef.current = session.id;
    startOrderRef.current = liveOrderRef.current;
    setActiveDragId(session.id);
    setHoverTargetId(null);
    setLiveOrder(liveOrderRef.current);
    setDragOverlay({
      id: session.id,
      left: session.rect.left + (clientX - session.startX),
      top: session.rect.top + (clientY - session.startY),
      width: session.rect.width,
      height: session.rect.height,
    });

    if (session.pointerType === 'touch' && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(25);
      } catch {
        // Ignore vibration restrictions
      }
    }
  }, [clearHoldTimer]);

  const finishDrag = useCallback((commit: boolean) => {
    clearHoldTimer();
    const wasActiveId = activeIdRef.current;
    const finalOrder = liveOrderRef.current;
    const initialOrder = startOrderRef.current;

    pendingRef.current = null;
    activeIdRef.current = null;
    setActiveDragId(null);
    setHoverTargetId(null);
    setDragOverlay(null);
    setLiveOrder(null);

    if (wasActiveId) {
      justDraggedUntilRef.current = Date.now() + 260;
      if (commit && !ordersEqual(initialOrder, finalOrder)) {
        onCommitOrderRef.current(finalOrder);
      }
    }
  }, [clearHoldTimer]);

  useEffect(() => {
    if (!activeDragId) return;

    const prevUserSelect = document.body.style.userSelect;
    const prevWebkitUserSelect = (document.body.style as CSSStyleDeclaration & { webkitUserSelect?: string }).webkitUserSelect;
    document.body.style.userSelect = 'none';
    (document.body.style as CSSStyleDeclaration & { webkitUserSelect?: string }).webkitUserSelect = 'none';

    const preventTouchScroll = (ev: TouchEvent) => {
      if (ev.cancelable) {
        ev.preventDefault();
      }
    };

    window.addEventListener('touchmove', preventTouchScroll, { passive: false });

    return () => {
      document.body.style.userSelect = prevUserSelect;
      (document.body.style as CSSStyleDeclaration & { webkitUserSelect?: string }).webkitUserSelect =
        prevWebkitUserSelect ?? '';
      window.removeEventListener('touchmove', preventTouchScroll);
    };
  }, [activeDragId]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const session = pendingRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      lastPointerRef.current = { x: e.clientX, y: e.clientY };

      if (!activeIdRef.current) {
        const dist = Math.hypot(e.clientX - session.startX, e.clientY - session.startY);
        if (session.pointerType === 'touch' || session.pointerType === 'pen') {
          if (dist > TOUCH_MOVE_CANCEL_PX) {
            clearHoldTimer();
            pendingRef.current = null;
          }
          return;
        }
        const threshold = session.isHandle ? MOUSE_HANDLE_THRESHOLD_PX : MOUSE_DRAG_THRESHOLD_PX;
        if (dist >= threshold) {
          activateDrag(session, e.clientX, e.clientY);
        }
        return;
      }

      // Actively dragging
      if (e.cancelable) {
        e.preventDefault();
      }

      setDragOverlay({
        id: session.id,
        left: session.rect.left + (e.clientX - session.startX),
        top: session.rect.top + (e.clientY - session.startY),
        width: session.rect.width,
        height: session.rect.height,
      });

      // Gentle viewport auto-scroll when near top/bottom edges
      const edgeThreshold = 76;
      if (e.clientY < edgeThreshold) {
        window.scrollBy({ top: -12, behavior: 'auto' });
      } else if (e.clientY > window.innerHeight - edgeThreshold) {
        window.scrollBy({ top: 12, behavior: 'auto' });
      }

      const hitId = findHitCardId(e.clientX, e.clientY, session.id);
      setHoverTargetId(hitId);

      if (hitId) {
        const now = Date.now();
        if (now - lastSwapAtRef.current >= SWAP_COOLDOWN_MS) {
          const next = reorderDashboardOrder(liveOrderRef.current, session.id, hitId);
          if (!ordersEqual(liveOrderRef.current, next)) {
            lastSwapAtRef.current = now;
            liveOrderRef.current = next;
            setLiveOrder(next);
          }
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const session = pendingRef.current;
      if (!session || e.pointerId !== session.pointerId) return;
      finishDrag(true);
    };

    const handlePointerCancel = (e: PointerEvent) => {
      const session = pendingRef.current;
      if (!session || e.pointerId !== session.pointerId) return;
      finishDrag(Boolean(activeIdRef.current));
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeIdRef.current) {
        liveOrderRef.current = startOrderRef.current;
        finishDrag(false);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activateDrag, clearHoldTimer, findHitCardId, finishDrag]);

  useEffect(() => {
    return () => {
      clearHoldTimer();
    };
  }, [clearHoldTimer]);

  const handleCardPointerDown = useCallback(
    (id: HomeFeatureId) => (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-no-drag="true"]')) return;

      const cardEl = cardElementsRef.current.get(id) ?? e.currentTarget;
      const rect = cardEl.getBoundingClientRect();
      const isHandle = Boolean(target?.closest('[data-drag-handle="true"]'));

      clearHoldTimer();
      const session: PendingSession = {
        id,
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        startX: e.clientX,
        startY: e.clientY,
        rect,
        isHandle,
      };
      pendingRef.current = session;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };

      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        holdTimerRef.current = window.setTimeout(() => {
          const current = pendingRef.current;
          if (current && current.pointerId === session.pointerId && !activeIdRef.current) {
            activateDrag(current, lastPointerRef.current.x, lastPointerRef.current.y);
          }
        }, TOUCH_HOLD_DELAY_MS);
      }
    },
    [activateDrag, clearHoldTimer]
  );

  const handleCardClickCapture = useCallback((e: React.MouseEvent<HTMLElement>) => {
    if (Date.now() < justDraggedUntilRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  const handleCardContextMenu = useCallback((e: React.MouseEvent<HTMLElement>) => {
    if (
      activeIdRef.current ||
      (pendingRef.current &&
        (pendingRef.current.pointerType === 'touch' || pendingRef.current.pointerType === 'pen'))
    ) {
      e.preventDefault();
    }
  }, []);

  return {
    activeDragId,
    hoverTargetId,
    dragOverlay,
    renderedOrder: liveOrder ?? orderedIds,
    registerCardRef,
    handleCardPointerDown,
    handleCardClickCapture,
    handleCardContextMenu,
  };
}
