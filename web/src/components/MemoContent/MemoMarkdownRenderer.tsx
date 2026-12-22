import type { Element } from "hast";
import { type ComponentProps, memo, type ReactNode, Suspense } from "react";
import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import { buildRehypePlugins, buildRemarkPlugins } from "@/components/MemoContent/pipeline";
import { isMentionElement, isTagElement, isTaskListItemElement } from "@/types/markdown";
import type { Attachment } from "@/types/proto/api/attachment_service_pb";
import { lazyWithReload } from "@/utils/lazy";
import { resolveManagedAttachmentImageSource } from "@/utils/managed-attachment";
import { CodeBlock } from "./CodeBlock";
import { memoUrlTransform } from "./constants";
import { MarkdownRenderContext, rootMarkdownRenderContext } from "./MarkdownRenderContext";
import { Mention } from "./Mention";
import {
  AnchorLink,
  Blockquote,
  Callout,
  CalloutTitle,
  Details,
  Heading,
  HorizontalRule,
  Image,
  InlineCode,
  isCalloutKind,
  Link,
  List,
  ListItem,
  Paragraph,
  Spoiler,
  Summary,
} from "./markdown";
import { hasMathSyntax } from "./math";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "./Table";
import { Tag } from "./Tag";
import { TaskListItem } from "./TaskListItem";
import { TrustedIframe } from "./TrustedIframe";

export interface MemoMarkdownRendererProps {
  content: string;
  attachments?: Attachment[];
  resolvedMentionUsernames: Set<string>;
  /** Resource name of the memo (e.g. `memos/abc123`), used to target footnote links at the detail page. */
  memoName?: string;
  /** Collection page that opened the memo detail. */
  parentPage?: string;
  /** Whether the memo is rendered as a collapsed feed card. */
  compact?: boolean;
}

type RemarkPlugins = NonNullable<ComponentProps<typeof ReactMarkdown>["remarkPlugins"]>;
type RehypePlugins = NonNullable<ComponentProps<typeof ReactMarkdown>["rehypePlugins"]>;

interface MemoMarkdownRendererCoreProps extends MemoMarkdownRendererProps {
  /** Math plugins injected by MathMarkdownRenderer; the remark ones must run before remarkGfm. */
  mathRemarkPlugins?: RemarkPlugins;
  mathRehypePlugins?: RehypePlugins;
}

const MathMarkdownRenderer = lazyWithReload(() => import("./MathMarkdownRenderer"));

function getMentionUsername(node: Element, children?: ReactNode): string {
  const dataMention = node.properties?.["data-mention"];
  if (typeof dataMention === "string" && dataMention !== "") {
    return dataMention;
  }

  const camelDataMention = (node.properties as Record<string, unknown> | undefined)?.dataMention;
  if (typeof camelDataMention === "string" && camelDataMention !== "") {
    return camelDataMention;
  }

  const text = Array.isArray(children) ? children.join("") : children;
  if (typeof text === "string" && text.startsWith("@")) {
    return text.slice(1);
  }

  return "";
}

export const MemoMarkdownRendererCore = ({
  content,
  attachments = [],
  resolvedMentionUsernames,
  memoName,
  parentPage,
  compact,
  mathRemarkPlugins = [],
  mathRehypePlugins = [],
}: MemoMarkdownRendererCoreProps) => {
  const markdownComponents: Components = {
    input: ({ node, ...inputProps }) => {
      if (node && isTaskListItemElement(node)) {
        return <TaskListItem {...inputProps} node={node} />;
      }
      return <input {...inputProps} />;
    },
    span: ({ node, ...spanProps }) => {
      if (node && isMentionElement(node)) {
        const username = getMentionUsername(node, spanProps.children);
        return <Mention {...spanProps} node={node} data-mention={username} resolved={resolvedMentionUsernames.has(username)} />;
      }
      if (node && isTagElement(node)) {
        return <Tag {...spanProps} node={node} />;
      }
      const className = typeof spanProps.className === "string" ? spanProps.className : "";
      if (className.split(" ").includes("spoiler")) {
        return <Spoiler {...spanProps} node={node} />;
      }
      if (className.split(" ").includes("color-swatch")) {
        const color = node?.properties?.["data-color"];
        return (
          <span
            aria-hidden
            className="me-1 inline-block size-[0.8em] rounded-[3px] border border-foreground/25 align-[-0.05em]"
            style={typeof color === "string" ? { backgroundColor: color } : undefined}
          />
        );
      }
      return <span {...spanProps} />;
    },
    div: ({ node, children, ...divProps }) => {
      const kind = node?.properties?.["data-callout"];
      if (isCalloutKind(kind)) {
        return (
          <Callout kind={kind} node={node} {...divProps}>
            {children}
          </Callout>
        );
      }
      return <div {...divProps}>{children}</div>;
    },
    mark: ({ children, ...markProps }) => (
      <mark className="rounded-sm bg-yellow-300/50 px-0.5 text-inherit dark:bg-yellow-400/30" {...markProps}>
        {children}
      </mark>
    ),
    h1: ({ children, ...props }) => (
      <Heading level={1} {...props}>
        {children}
      </Heading>
    ),
    h2: ({ children, ...props }) => (
      <Heading level={2} {...props}>
        {children}
      </Heading>
    ),
    h3: ({ children, ...props }) => (
      <Heading level={3} {...props}>
        {children}
      </Heading>
    ),
    h4: ({ children, ...props }) => (
      <Heading level={4} {...props}>
        {children}
      </Heading>
    ),
    h5: ({ children, ...props }) => (
      <Heading level={5} {...props}>
        {children}
      </Heading>
    ),
    h6: ({ children, ...props }) => (
      <Heading level={6} {...props}>
        {children}
      </Heading>
    ),
    p: ({ node, children, ...props }) => {
      const kind = node?.properties?.["data-callout-title"];
      if (isCalloutKind(kind)) {
        return (
          <CalloutTitle kind={kind} node={node} {...props}>
            {children}
          </CalloutTitle>
        );
      }
      return (
        <Paragraph node={node} {...props}>
          {children}
        </Paragraph>
      );
    },
    blockquote: ({ children, ...props }) => <Blockquote {...props}>{children}</Blockquote>,
    details: Details,
    summary: Summary,
    hr: (props) => <HorizontalRule {...props} />,
    ul: ({ children, ...props }) => <List {...props}>{children}</List>,
    ol: ({ children, ...props }) => (
      <List ordered {...props}>
        {children}
      </List>
    ),
    li: ({ children, ...props }) => <ListItem {...props}>{children}</ListItem>,
    a: ({ children, href, ...props }) => {
      // In-page anchors (footnote refs/backrefs, heading links) navigate within the memo rather
      // than opening a new tab; everything else is treated as an external link.
      if (typeof href === "string" && href.startsWith("#")) {
        return (
          <AnchorLink href={href} memoName={memoName} parentPage={parentPage} compact={compact} {...props}>
            {children}
          </AnchorLink>
        );
      }
      return (
        <Link href={href} {...props}>
          {children}
        </Link>
      );
    },
    code: ({ children, ...props }) => <InlineCode {...props}>{children}</InlineCode>,
    iframe: TrustedIframe,
    img: ({ src, ...props }) => <Image {...props} src={resolveManagedAttachmentImageSource(src, attachments)} />,
    pre: CodeBlock,
    table: ({ children, ...props }) => <Table {...props}>{children}</Table>,
    thead: ({ children, ...props }) => <TableHead {...props}>{children}</TableHead>,
    tbody: ({ children, ...props }) => <TableBody {...props}>{children}</TableBody>,
    tr: ({ children, ...props }) => <TableRow {...props}>{children}</TableRow>,
    th: ({ children, ...props }) => <TableHeaderCell {...props}>{children}</TableHeaderCell>,
    td: ({ children, ...props }) => <TableCell {...props}>{children}</TableCell>,
  };

  return (
    <MarkdownRenderContext.Provider value={rootMarkdownRenderContext}>
      <ReactMarkdown
        remarkPlugins={buildRemarkPlugins(mathRemarkPlugins)}
        rehypePlugins={buildRehypePlugins(mathRehypePlugins)}
        urlTransform={memoUrlTransform}
        components={markdownComponents}
      >
        {content}
      </ReactMarkdown>
    </MarkdownRenderContext.Provider>
  );
};

const MemoMarkdownRendererComponent = (props: MemoMarkdownRendererProps) => {
  if (!hasMathSyntax(props.content)) {
    return <MemoMarkdownRendererCore {...props} />;
  }

  return (
    <Suspense fallback={<MemoMarkdownRendererCore {...props} />}>
      <MathMarkdownRenderer {...props} />
    </Suspense>
  );
};

const haveEqualResolvedMentions = (left: Set<string>, right: Set<string>) => {
  if (left === right) return true;
  if (left.size !== right.size) return false;
  return Array.from(left).every((username) => right.has(username));
};

export const MemoMarkdownRenderer = memo(
  MemoMarkdownRendererComponent,
  (previous, next) =>
    previous.content === next.content &&
    previous.attachments === next.attachments &&
    previous.memoName === next.memoName &&
    previous.parentPage === next.parentPage &&
    previous.compact === next.compact &&
    haveEqualResolvedMentions(previous.resolvedMentionUsernames, next.resolvedMentionUsernames),
);
