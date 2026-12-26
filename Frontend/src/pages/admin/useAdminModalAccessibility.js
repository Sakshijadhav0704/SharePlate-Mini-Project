import { useEffect, useRef } from "react";

const FOCUSABLE_SELECTOR = [
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[tabindex]:not([tabindex='-1'])"
].join(",");

export default function useAdminModalAccessibility(isOpen, modalRef, onClose) {
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        const modal = modalRef.current;
        if (!isOpen || !modal) return undefined;

        const previouslyFocused = document.activeElement;
        const getFocusableElements = () => Array.from(modal.querySelectorAll(FOCUSABLE_SELECTOR))
            .filter((element) => element.getClientRects().length > 0);

        const focusableElements = getFocusableElements();
        (focusableElements[0] || modal).focus();

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onCloseRef.current();
                return;
            }
            if (event.key !== "Tab") return;

            const currentFocusableElements = getFocusableElements();
            if (!currentFocusableElements.length) {
                event.preventDefault();
                modal.focus();
                return;
            }

            const first = currentFocusableElements[0];
            const last = currentFocusableElements[currentFocusableElements.length - 1];
            if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
                event.preventDefault();
                first.focus();
            }
        };

        modal.addEventListener("keydown", handleKeyDown);
        return () => {
            modal.removeEventListener("keydown", handleKeyDown);
            if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
                previouslyFocused.focus();
            }
        };
    }, [isOpen, modalRef]);
}
