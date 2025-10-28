import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type Ref,
  type RefObject,
} from "react";

/**
 * Supported popover placement options.
 * Includes base (top, bottom, left, right) and extended variants (start/end).
 */
type Placement =
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "top-start"
  | "top-end"
  | "bottom-start"
  | "bottom-end"
  | "left-start"
  | "left-end"
  | "right-start"
  | "right-end";

/** Props for the main Popover component */
interface PopoverProps {
  /** Popover children (Trigger, Content, Close) */
  children: React.ReactNode;
  /** Preferred position of the popover relative to trigger */
  placement?: Placement;
}

/** Context type used to share popover state and helpers between components */
interface PopoverContextType {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  placement: Placement;
  triggerRef: RefObject<HTMLElement | null>;
}

/** Context to store popover state and actions */
const PopoverContext = createContext<PopoverContextType>({
  isOpen: false,
  open: () => {
    throw new Error("Popover context can be used outside the provider");
  },
  close: () => {
    throw new Error("Popover context can be used outside the provider");
  },
  toggle: () => {
    throw new Error("Popover context can be used outside the provider");
  },
  placement: "bottom",
  triggerRef: { current: null },
});

/**
 * Custom hook to access popover context safely.
 * @throws Error if used outside a Popover provider
 */
function usePopoverContext() {
  const context = useContext(PopoverContext);
  if (!context) {
    throw new Error("usePopoverContext must be used within a PopoverProvider");
  }
  return context;
}

/**
 * PopoverRoot Component
 *
 * A lightweight popover system that positions a floating element (the "content")
 * relative to a trigger element (like a button or icon).
 *
 * It uses the `getCoords()` utility internally to calculate the popover's position
 * based on the given placement (e.g. "bottom-start", "top-end", etc.) and automatically
 * adjusts when the window resizes.
 *
 * ---
 * 🧩 Example Usage:
 * ```tsx
 <Popover placement="bottom-start">
   <Popover.Trigger>
     <button>Toggle Popover</button>
   </Popover.Trigger>
   <Popover.Content>
     <p>This is the popover content.</p>
     <Popover.Close>
       <button>Close Popover</button>
     </Popover.Close>
   </Popover.Content>
 </Popover>
 * ```
 *
 * 💡 Features:
 * - Supports all 12 popover placements (`top`, `bottom-start`, `right-end`, etc.)
 * - Automatically repositions on window resize
 * - Prevents overflow outside the viewport
 * - Accepts any React element as trigger or content
 */
function Popover({ children, placement = "bottom" }: PopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLElement | null>(null);

  const value: PopoverContextType = {
    isOpen,
    open: () => setIsOpen(true),
    close: () => setIsOpen(false),
    toggle: () => setIsOpen((prev) => !prev),
    placement,
    triggerRef,
  };

  return (
    <PopoverContext.Provider value={value}>{children}</PopoverContext.Provider>
  );
}

/** Props for the Popover trigger element */
interface PopoverTriggerProps<T extends HTMLElement = HTMLElement> {
  /** The trigger element (e.g., button) */
  children: ReactElement<React.HTMLAttributes<T> & { ref?: Ref<T> }>;
  /** Optional forwarded ref */
  ref?: Ref<T>;
}

/**
 * Popover.Trigger — wraps a clickable element that toggles the popover.
 */
function PopoverTrigger<T extends HTMLElement = HTMLElement>({
  children,
  ref,
}: PopoverTriggerProps<T>) {
  const { toggle, triggerRef } = usePopoverContext();

  if (!isValidElement(children)) return children;

  const existingOnClick = children.props.onClick as
    | ((e: React.MouseEvent<T>) => void)
    | undefined;

  return cloneElement(children, {
    onClick: (e: React.MouseEvent<T>) => {
      existingOnClick?.(e);
      toggle();
    },
    ref: composeRefs(ref, triggerRef as Ref<T>),
  });
}

/** Props for Popover.Content */
interface PopoverContentProps {
  /** Popover inner content */
  children: React.ReactNode;
  /** Distance (in px) between trigger and popover */
  offset?: number;
}

/**
 * Popover.Content — displays the floating panel when the popover is open.
 */
function PopoverContent({ children, offset }: PopoverContentProps) {
  const { isOpen } = usePopoverContext();

  if (!isOpen) return null;

  return <PopoverContentInner offset={offset}>{children}</PopoverContentInner>;
}

/**
 * Internal Popover content component that calculates and positions the popover.
 */
function PopoverContentInner({ children, offset = 8 }: PopoverContentProps) {
  const { isOpen, triggerRef, placement, close } = usePopoverContext();
  const contentRef = useRef<HTMLDialogElement>(null);
  useCloseOnOutsideClick(contentRef, isOpen, close);
  useFocusTrap(contentRef, isOpen);

  const [style, setStyle] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  useLayoutEffect(() => {
    const trigger = triggerRef.current?.getBoundingClientRect();
    const content = contentRef.current?.getBoundingClientRect();
    if (!trigger || !content) return;

    const coords = getCoords({ trigger, content, placement, offset });
    setStyle(coords);
  }, []);

  return (
    <dialog
      ref={contentRef}
      open={true}
      style={{
        position: "fixed",
        top: style.top,
        left: style.left,
        margin: 0,
      }}
    >
      {children}
    </dialog>
  );
}

/** Props for Popover.Close */
interface PopoverCloseProps {
  /** Element that triggers closing (e.g., button or link) */
  children: ReactElement<React.HTMLAttributes<HTMLElement>>;
}

/**
 * Popover.Close — wraps an element that closes the popover on click.
 */
function PopoverClose({ children }: PopoverCloseProps) {
  const { close, triggerRef } = usePopoverContext();
  const existingOnClick = children.props.onClick as
    | ((e: React.MouseEvent) => void)
    | undefined;

  return cloneElement(children, {
    onClick: (e: React.MouseEvent) => {
      existingOnClick?.(e);
      close();
      triggerRef?.current?.focus();
    },
  });
}

Popover.Trigger = PopoverTrigger;
Popover.Content = PopoverContent;
Popover.Close = PopoverClose;
export default Popover;

/**
 * Utility function to merge multiple refs into a single ref callback.
 * Ensures all refs (callback or object types) are updated with the same node.
 */
function composeRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
  return (node: T) => {
    refs.forEach((ref) => {
      if (!ref) return;
      if (typeof ref === "function") {
        ref(node);
      } else {
        (ref as React.RefObject<T | null>).current = node;
      }
    });
  };
}

/** Parameters for getCoords() */
interface GetCoordsOptions {
  trigger: DOMRect;
  content: DOMRect;
  placement: Placement;
  offset: number;
}

/**
 * Calculates the (top, left) coordinates for positioning the popover content.
 * Supports 12 placement options (including start/end) and ensures visibility
 * within the viewport by clamping values and providing automatic fallback.
 */
function getCoords({ trigger, content, placement, offset }: GetCoordsOptions) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const base = {
    top: trigger.top - content.height - offset,
    bottom: trigger.bottom + offset,
    left: trigger.left - content.width - offset,
    right: trigger.right + offset,
    centerX: trigger.left + trigger.width / 2 - content.width / 2,
    centerY: trigger.top + trigger.height / 2 - content.height / 2,
  };

  const placements: Record<
    Placement,
    { top: number; left: number; fits: boolean; fallback: Placement }
  > = {
    // --- top variations ---
    top: {
      top: base.top,
      left: base.centerX,
      fits: base.top >= 0,
      fallback: "bottom",
    },
    "top-start": {
      top: base.top,
      left: trigger.left,
      fits: base.top >= 0,
      fallback: "bottom-start",
    },
    "top-end": {
      top: base.top,
      left: trigger.right - content.width,
      fits: base.top >= 0,
      fallback: "bottom-end",
    },

    // --- bottom variations ---
    bottom: {
      top: base.bottom,
      left: base.centerX,
      fits: base.bottom + content.height <= vh,
      fallback: "top",
    },
    "bottom-start": {
      top: base.bottom,
      left: trigger.left,
      fits: base.bottom + content.height <= vh,
      fallback: "top-start",
    },
    "bottom-end": {
      top: base.bottom,
      left: trigger.right - content.width,
      fits: base.bottom + content.height <= vh,
      fallback: "top-end",
    },

    // --- left variations ---
    left: {
      top: base.centerY,
      left: base.left,
      fits: base.left >= 0,
      fallback: "right",
    },
    "left-start": {
      top: trigger.top,
      left: base.left,
      fits: base.left >= 0,
      fallback: "right-start",
    },
    "left-end": {
      top: trigger.bottom - content.height,
      left: base.left,
      fits: base.left >= 0,
      fallback: "right-end",
    },

    // --- right variations ---
    right: {
      top: base.centerY,
      left: base.right,
      fits: base.right + content.width <= vw,
      fallback: "left",
    },
    "right-start": {
      top: trigger.top,
      left: base.right,
      fits: base.right + content.width <= vw,
      fallback: "left-start",
    },
    "right-end": {
      top: trigger.bottom - content.height,
      left: base.right,
      fits: base.right + content.width <= vw,
      fallback: "left-end",
    },
  };

  const pos = placements[placement];
  const chosen = pos.fits ? pos : placements[pos.fallback];

  const top = Math.min(Math.max(0, chosen.top), vh - content.height);
  const left = Math.min(Math.max(0, chosen.left), vw - content.width);

  return { top, left, placement: pos.fits ? placement : pos.fallback };
}

/*
 * Custom hook to close  the popover when clicking outside of it.
 */
export function useCloseOnOutsideClick(
  popoverRef: RefObject<HTMLElement | null>,
  isOpen: boolean,
  close: () => void,
) {
  useLayoutEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        isOpen &&
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        close();
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, close, popoverRef]);
}

/*
 * Hook for focus trapping within the popover content
 */

export function useFocusTrap(
  popoverRef: RefObject<HTMLElement | null>,
  isOpen: boolean,
) {
  useLayoutEffect(() => {
    if (!isOpen || !popoverRef.current) return;

    const focusableSelectors =
      'a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), iframe, object, embed, [tabindex="0"], [contenteditable]';
    const focusableElements = Array.from(
      popoverRef.current.querySelectorAll<HTMLElement>(focusableSelectors),
    );

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    firstElement?.focus();

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, popoverRef]);
}
