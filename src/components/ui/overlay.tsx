"use client";
/*
 * Menus, dialogs and drawers. All in-page (the hosted preview blocks browser dialogs).
 * Esc closes the top layer, focus moves into a dialog and returns to the opener on close.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";

export function useDismiss(open: boolean, onClose: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, ref]);
}

/** Popover menu anchored to its trigger. Arrow keys move between items. */
export function Menu({
  trigger,
  children,
  align = "left",
  width = 240,
  label,
  placement = "below",
}: {
  trigger: (p: { open: boolean; toggle: () => void; "aria-expanded": boolean; "aria-haspopup": "menu" }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  width?: number;
  label: string;
  placement?: "below" | "above";
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<React.CSSProperties | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useDismiss(open, close, ref);
  // The menu is fixed to the viewport, placed from the trigger's box, so a scrolling or narrow
  // parent (the sidebar) neither clips it nor scrolls sideways to show it.
  useLayoutEffect(() => {
    if (!open) return setPos(null);
    const place = () => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const w = Math.min(width, vw - 16);
      const left = Math.max(8, Math.min(align === "left" ? r.left : r.right - w, vw - w - 8));
      setPos(
        placement === "below"
          ? { top: r.bottom + 6, left, width: w, maxHeight: vh - r.bottom - 14 }
          : { bottom: vh - r.top + 6, left, width: w, maxHeight: r.top - 14 },
      );
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, width, align, placement]);
  useEffect(() => {
    if (open && pos) ref.current?.querySelector<HTMLElement>("[role=menu] [role=menuitem], [role=menu] input")?.focus({ preventScroll: true });
  }, [open, pos !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} style={{ position: "relative", display: "inline-flex" }}>
      {trigger({ open, toggle: () => setOpen((o) => !o), "aria-expanded": open, "aria-haspopup": "menu" })}
      {open && pos && (
        <div
          role="menu"
          aria-label={label}
          className="menu fade-in"
          style={{ position: "fixed", ...pos, overflowY: "auto" }}
          onKeyDown={(e) => {
            const items = Array.from(ref.current?.querySelectorAll<HTMLElement>("[role=menuitem]:not([aria-disabled=true])") ?? []);
            const i = items.indexOf(document.activeElement as HTMLElement);
            if (e.key === "ArrowDown") {
              e.preventDefault();
              items[(i + 1) % items.length]?.focus();
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              items[(i - 1 + items.length) % items.length]?.focus();
            }
          }}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  icon,
  children,
  onSelect,
  hint,
  disabled,
  danger,
  title,
}: {
  icon?: Parameters<typeof Icon>[0]["name"];
  children: ReactNode;
  onSelect: () => void;
  hint?: ReactNode;
  disabled?: boolean;
  danger?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className="ni"
      aria-disabled={disabled || undefined}
      title={title}
      onClick={() => !disabled && onSelect()}
      style={{ opacity: disabled ? 0.45 : 1, cursor: disabled ? "not-allowed" : "pointer", color: danger ? "var(--critical)" : undefined }}
    >
      {icon && <Icon name={icon} />}
      <span style={{ flex: 1, minWidth: 0 }} className="truncate1">{children}</span>
      {hint && <span style={{ fontSize: 11, color: "var(--text-3)" }}>{hint}</span>}
    </button>
  );
}

export const MenuSep = () => <div className="hr" style={{ margin: "4px 0" }} />;
export const MenuLabel = ({ children }: { children: ReactNode }) => <div className="lb" style={{ padding: "6px 8px 2px" }}>{children}</div>;

function Portal({ children }: { children: ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setEl(document.body);
  }, []);
  return el ? createPortal(children, el) : null;
}

function useFocusTrap(open: boolean, ref: React.RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => {
      const first = ref.current?.querySelector<HTMLElement>("[data-autofocus], input, textarea, select, button:not([data-close])");
      (first ?? ref.current)?.focus();
    }, 10);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
      if (e.key === "Tab" && ref.current) {
        const f = Array.from(ref.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input, textarea, select, [tabindex='0']"));
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey, true);
      opener?.focus?.();
    };
  }, [open, onClose, ref]);
}

export function Dialog({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  width = 520,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  eyebrow?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(open, ref, onClose);
  if (!open) return null;
  return (
    <Portal>
      <div style={{ position: "fixed", inset: 0, background: "var(--scrim)", zIndex: 90, display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: "10vh" }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div ref={ref} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined} tabIndex={-1} className="fade-in" style={{ width: `min(${width}px, calc(100vw - 32px))`, maxHeight: "80vh", display: "flex", flexDirection: "column", background: "var(--surface-1)", border: "1px solid var(--line-strong)", borderRadius: 12, boxShadow: "var(--shadow)", outline: "none" }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "16px 18px 10px" }}>
            <div style={{ flex: 1 }}>
              {eyebrow && <div className="lb">{eyebrow}</div>}
              <h2 className="se" style={{ margin: eyebrow ? "4px 0 0" : 0, fontSize: 19, lineHeight: "24px" }}>{title}</h2>
            </div>
            <button type="button" className="ibtn ibtn-sm" data-close aria-label="Close" onClick={onClose}>
              <Icon name="x" size={14} />
            </button>
          </div>
          <div className="scroll" style={{ padding: "4px 18px 16px" }}>{children}</div>
          {footer && <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, padding: "12px 18px", borderTop: "1px solid var(--line)" }}>{footer}</div>}
        </div>
      </div>
    </Portal>
  );
}

export function Drawer({ open, onClose, title, children, width = 420, side = "right", eyebrow }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; width?: number; side?: "right" | "left"; eyebrow?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(open, ref, onClose);
  if (!open) return null;
  return (
    <Portal>
      <div style={{ position: "fixed", inset: 0, background: "var(--scrim)", zIndex: 85 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div ref={ref} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : "Panel"} tabIndex={-1} className="slide-in-right" style={{ position: "absolute", top: 0, bottom: 0, [side]: 0, width: `min(${width}px, 100vw)`, background: "var(--surface-1)", borderLeft: side === "right" ? "1px solid var(--line-strong)" : undefined, borderRight: side === "left" ? "1px solid var(--line-strong)" : undefined, display: "flex", flexDirection: "column", outline: "none" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderBottom: "1px solid var(--line)" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {eyebrow && <div className="lb">{eyebrow}</div>}
              <div style={{ fontWeight: 600 }} className="truncate1">{title}</div>
            </div>
            <button type="button" className="ibtn ibtn-sm" data-close aria-label="Close" onClick={onClose}>
              <Icon name="x" size={14} />
            </button>
          </div>
          <div className="scroll" style={{ flex: 1 }}>{children}</div>
        </div>
      </div>
    </Portal>
  );
}

/** Inline confirm row used instead of browser confirm(). */
export function useConfirm() {
  const [ask, setAsk] = useState<null | { title: string; body: ReactNode; confirm: string; danger?: boolean; run: () => void }>(null);
  const node = (
    <Dialog
      open={!!ask}
      onClose={() => setAsk(null)}
      title={ask?.title ?? ""}
      width={440}
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={() => setAsk(null)}>Cancel</button>
          <button
            type="button"
            className={ask?.danger ? "btn btn-danger-fill" : "btn btn-primary"}
            onClick={() => {
              ask?.run();
              setAsk(null);
            }}
          >
            {ask?.confirm}
          </button>
        </>
      }
    >
      <div style={{ color: "var(--text-2)" }}>{ask?.body}</div>
    </Dialog>
  );
  return { confirm: setAsk, node };
}
