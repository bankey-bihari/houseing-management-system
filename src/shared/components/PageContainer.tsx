import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

/** Consistent page padding/rhythm — docs/05-DESIGN-SYSTEM.md §3 spacing scale. */
export function PageContainer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex w-full flex-col gap-6 px-6 py-8 lg:px-8", className)}>
      {children}
    </div>
  );
}
