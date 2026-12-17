import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ChipColor =
  | "default"
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "danger";
type ChipVariant = "solid" | "flat" | "light" | "bordered";
type ChipSize = "sm" | "md" | "lg";

export interface ChipProps extends React.ComponentProps<"span"> {
  color?: ChipColor;
  size?: ChipSize;
  variant?: ChipVariant;
}

function colorVariant(color: ChipColor) {
  if (color === "danger") {
    return "destructive" as const;
  }
  if (color === "success") {
    return "success" as const;
  }
  if (color === "warning") {
    return "warning" as const;
  }
  if (color === "secondary") {
    return "secondary" as const;
  }

  return "default" as const;
}

const SOFT: Record<ChipColor, string> = {
  default:
    "border border-border/70 bg-default-100/90 text-default-700 dark:bg-default-100 dark:text-default-600",
  primary:
    "border border-primary/25 bg-primary-100/80 text-primary-800 dark:bg-primary/20 dark:text-primary-700",
  secondary:
    "border border-secondary/20 bg-secondary-100/80 text-secondary-700 dark:bg-secondary/20 dark:text-secondary-600",
  success:
    "border border-success/20 bg-success-100/80 text-success-700 dark:bg-success/15 dark:text-success-400",
  warning:
    "border border-warning/25 bg-warning-100/85 text-warning-800 dark:bg-warning/15 dark:text-warning-400",
  danger:
    "border border-danger/20 bg-danger-100/80 text-danger-700 dark:bg-danger/15 dark:text-danger-400",
};

export function Chip({
  children,
  className,
  color = "default",
  size = "md",
  variant = "solid",
  ...props
}: ChipProps) {
  return (
    <Badge
      className={cn(
        // Tailwind v4 dropped bg-opacity-*: soft chips set their own tint.
        variant === "flat" || variant === "light" ? SOFT[color] : "",
        variant === "bordered" ? "border-current bg-transparent" : "",
        size === "sm" ? "px-1.5 py-0 text-[11px]" : "",
        size === "lg" ? "px-3 py-1 text-sm" : "",
        className,
      )}
      variant={colorVariant(color)}
      {...props}
    >
      {children}
    </Badge>
  );
}
