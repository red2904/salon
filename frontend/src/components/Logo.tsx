import { Scissors } from "lucide-react";
import { cn } from "@/lib/utils";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const iconSizes = {
  sm: 20,
  md: 24,
  lg: 32,
};

const Logo = ({ size = "md", className }: LogoProps) => (
  <Scissors
    size={iconSizes[size]}
    strokeWidth={2.2}
    className={cn("text-accent-pink shrink-0", className)}
  />
);

export default Logo;
