import { useState } from "react";
import { cn } from "@/lib/utils";
import type { ReactMarkdownProps } from "./types";

interface SpoilerProps extends React.HTMLAttributes<HTMLSpanElement>, ReactMarkdownProps {
  children: React.ReactNode;
}

/** Discord-style `||spoiler||`: blurred until clicked (or focused and activated). */
export const Spoiler = ({ children, className, node: _node, ...props }: SpoilerProps) => {
  const [revealed, setRevealed] = useState(false);
  return (
    <span
      role={revealed ? undefined : "button"}
      tabIndex={revealed ? undefined : 0}
      aria-label={revealed ? undefined : "剧透，点击显示"}
      onClick={() => setRevealed(true)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          setRevealed(true);
        }
      }}
      className={cn(
        "rounded-sm px-0.5 transition-[filter,background-color] duration-200",
        revealed ? "bg-muted/60" : "cursor-pointer select-none bg-foreground/20 blur-[5px] hover:bg-foreground/30",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
};
