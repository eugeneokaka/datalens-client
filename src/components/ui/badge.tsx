import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex w-fit items-center rounded-full px-2.5 py-1 text-[11px] font-semibold",
  {
    variants: {
      variant: {
        default: "bg-brand-soft text-forest",
        secondary: "bg-surface text-muted ring-1 ring-line",
        outline: "bg-line/50 text-muted",
        success: "bg-brand text-ink",
        warning: "bg-amber-100 text-amber-800",
        destructive: "bg-red-50 text-danger ring-1 ring-red-100",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.ComponentProps<"span">,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
