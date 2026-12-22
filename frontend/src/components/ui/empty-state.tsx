import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The one empty-state surface for the whole console (frontend-redesign.md §6: "an EmptyState - icon +
 * one line + a primary action - when empty"). Replaces the per-page hand-rolled dashed boxes, which had
 * drifted (py-10 vs py-12, some with no action). Pass `action` (a Button/Link) to invite the next step.
 */
export function EmptyState({
  icon: Icon,
  title,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 rounded-xl border border-dashed py-12 text-center",
        className,
      )}
    >
      <Icon className="size-7 text-muted-foreground" aria-hidden />
      <p className="text-sm text-muted-foreground">{title}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
