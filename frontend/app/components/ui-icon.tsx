import type { LucideIcon, LucideProps } from "lucide-react";

type IconSize = "xs" | "sm" | "md" | "lg" | "xl";

interface UiIconProps extends Omit<LucideProps, "size"> {
  icon: LucideIcon;
  size?: IconSize;
}

const iconSizeClasses: Record<IconSize, string> = {
  xs: "h-3 w-3",
  sm: "h-3.5 w-3.5",
  md: "h-4 w-4",
  lg: "h-6 w-6",
  xl: "h-5 w-5",
};

export default function UiIcon({
  icon: Icon,
  size = "sm",
  className,
  ...props
}: UiIconProps) {
  return (
    <Icon
      aria-hidden="true"
      focusable="false"
      className={["shrink-0", iconSizeClasses[size], className]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  );
}
