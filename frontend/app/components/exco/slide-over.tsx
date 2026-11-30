import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Reusable right-hand slide-over panel (mirrors the Projects "Resources" view,
 * but enters from the right). Used across EXCO for Action Items, division
 * details and Meeting History.
 */
export const SlideOver = ({
  open,
  onClose,
  title,
  subtitle,
  headerRight,
  children,
  widthClass = "sm:w-[60%]",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  headerRight?: ReactNode;
  children: ReactNode;
  widthClass?: string;
}) => {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (open) {
      const id = setTimeout(() => setShown(true), 10);
      return () => clearTimeout(id);
    }
    setShown(false);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div
        className={`absolute inset-0 bg-black/50 transition-opacity duration-200 ${shown ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
      />
      <div
        className={`absolute right-0 top-0 h-full w-full ${widthClass} bg-card shadow-2xl flex flex-col transition-transform duration-200 ${shown ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex items-start justify-between gap-3 border-b p-4">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-foreground truncate">{title}</h2>
            {subtitle && <div className="text-sm text-foreground/60 mt-0.5">{subtitle}</div>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerRight}
            <button
              onClick={onClose}
              title="Close"
              className="text-muted-foreground hover:text-foreground p-1 rounded outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
};
