import { createRoot } from "react-dom/client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useEffect, useState } from "react";

interface ConfirmOptions {
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
}

/**
 * Programmatic AlertDialog confirmation as drop-in replacement for window.confirm().
 *
 * Usage:
 *   if (!(await confirmDialog("Нест кардан?"))) return;
 *   if (!(await confirmDialog({ title: "...", description: "..." }))) return;
 *
 * Returns a Promise<boolean>.
 */
export function confirmDialog(opts: ConfirmOptions | string): Promise<boolean> {
  const options: ConfirmOptions =
    typeof opts === "string" ? { title: opts } : opts;

  return new Promise<boolean>((resolve) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    const cleanup = () => {
      // Defer to allow exit animation
      setTimeout(() => {
        try { root.unmount(); } catch { /* noop */ }
        try { host.remove(); } catch { /* noop */ }
      }, 200);
    };

    function Dialog() {
      const [open, setOpen] = useState(false);
      useEffect(() => { setOpen(true); }, []);

      const handle = (value: boolean) => {
        setOpen(false);
        cleanup();
        resolve(value);
      };

      return (
        <AlertDialog open={open} onOpenChange={(o) => !o && handle(false)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{options.title ?? "Тасдиқ кунед"}</AlertDialogTitle>
              {options.description && (
                <AlertDialogDescription>{options.description}</AlertDialogDescription>
              )}
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => handle(false)}>
                {options.cancelText ?? "Бекор кардан"}
              </AlertDialogCancel>
              <AlertDialogAction onClick={() => handle(true)}>
                {options.confirmText ?? "Тасдиқ"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      );
    }

    root.render(<Dialog />);
  });
}
