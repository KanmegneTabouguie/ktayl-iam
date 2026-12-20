import { RefreshCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/**
 * The one inline error surface for the whole console (frontend-redesign.md §6: "inline error with a
 * Retry"). Replaces the per-page hand-rolled destructive Card so the shape, spacing and the Retry
 * affordance are identical everywhere. Pass `onRetry` (the page's reload) to show the Retry button.
 */
export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <Card className={cn("mb-4 border-destructive/40 p-4 text-sm text-destructive", className)}>
      <div className="flex items-center justify-between gap-3">
        <span>Error: {message}</span>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            <RefreshCcw className="size-3.5" /> Retry
          </Button>
        )}
      </div>
    </Card>
  );
}
