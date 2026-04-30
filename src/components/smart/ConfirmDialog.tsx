import { useState, useCallback, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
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
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

interface ConfirmOptions {
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}

/**
 * Reusable hook to replace window.confirm() with shadcn AlertDialog.
 *
 * Example:
 *   const { confirm, dialog } = useConfirm();
 *   const handleDelete = async () => {
 *     if (!(await confirm({ title: "Нест кардан?", destructive: true }))) return;
 *     await doDelete();
 *   };
 *   return (<>{dialog}<Button onClick={handleDelete}>...</Button></>);
 */
export function useConfirm() {
  const { t } = useTranslation();
  const [state, setState] = useState<{
    open: boolean;
    opts: ConfirmOptions;
    resolver: ((v: boolean) => void) | null;
  }>({ open: false, opts: {}, resolver: null });

  const confirm = useCallback((opts: ConfirmOptions = {}): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      setState({ open: true, opts, resolver: resolve });
    });
  }, []);

  const handleClose = (value: boolean) => {
    state.resolver?.(value);
    setState((s) => ({ ...s, open: false, resolver: null }));
  };

  const dialog: ReactNode = (
    <AlertDialog open={state.open} onOpenChange={(o) => !o && handleClose(false)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {state.opts.title ?? t("common.confirm", { defaultValue: "Тасдиқ кунед" })}
          </AlertDialogTitle>
          {state.opts.description && (
            <AlertDialogDescription>{state.opts.description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => handleClose(false)}>
            {state.opts.cancelText ?? t("common.cancel", { defaultValue: "Бекор кардан" })}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => handleClose(true)}
            className={cn(
              state.opts.destructive &&
                buttonVariants({ variant: "destructive" }),
            )}
          >
            {state.opts.confirmText ?? t("common.confirm", { defaultValue: "Тасдиқ" })}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { confirm, dialog };
}
