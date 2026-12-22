import { AlertOctagonIcon, AlertTriangleIcon, InfoIcon, LightbulbIcon, MessageSquareWarningIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { NestedMarkdownRenderContext } from "../MarkdownRenderContext";
import type { ReactMarkdownProps } from "./types";

export type CalloutKind = "note" | "tip" | "important" | "warning" | "caution";

const CALLOUT_STYLES: Record<CalloutKind, { box: string; title: string; Icon: typeof InfoIcon }> = {
  note: { box: "border-blue-500/40 bg-blue-500/5", title: "text-blue-600 dark:text-blue-400", Icon: InfoIcon },
  tip: { box: "border-green-500/40 bg-green-500/5", title: "text-green-600 dark:text-green-400", Icon: LightbulbIcon },
  important: {
    box: "border-purple-500/40 bg-purple-500/5",
    title: "text-purple-600 dark:text-purple-400",
    Icon: MessageSquareWarningIcon,
  },
  warning: { box: "border-amber-500/40 bg-amber-500/5", title: "text-amber-600 dark:text-amber-400", Icon: AlertTriangleIcon },
  caution: { box: "border-red-500/40 bg-red-500/5", title: "text-red-600 dark:text-red-400", Icon: AlertOctagonIcon },
};

export const isCalloutKind = (value: unknown): value is CalloutKind =>
  value === "note" || value === "tip" || value === "important" || value === "warning" || value === "caution";

interface CalloutProps extends React.HTMLAttributes<HTMLDivElement>, ReactMarkdownProps {
  kind: CalloutKind;
  children: React.ReactNode;
}

/** GitHub-style `> [!NOTE]` callout box; the title paragraph is styled by CalloutTitle. */
export const Callout = ({ kind, children, className, node: _node, ...props }: CalloutProps) => {
  const { box } = CALLOUT_STYLES[kind];
  return (
    <div className={cn("my-0 mb-2 rounded-md border-s-3 px-3 py-2 [&>*:last-child]:mb-0", box, className)} {...props}>
      <NestedMarkdownRenderContext>{children}</NestedMarkdownRenderContext>
    </div>
  );
};

interface CalloutTitleProps extends React.HTMLAttributes<HTMLParagraphElement>, ReactMarkdownProps {
  kind: CalloutKind;
  children: React.ReactNode;
}

export const CalloutTitle = ({ kind, children, className, node: _node, ...props }: CalloutTitleProps) => {
  const { title, Icon } = CALLOUT_STYLES[kind];
  return (
    <p className={cn("my-0 mb-1 flex items-center gap-1.5 font-medium", title, className)} {...props}>
      <Icon className="size-4 shrink-0" aria-hidden />
      {children}
    </p>
  );
};
