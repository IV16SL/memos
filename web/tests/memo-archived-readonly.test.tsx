import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TaskListItem } from "@/components/MemoContent/TaskListItem";
import MemoBody from "@/components/MemoView/components/MemoBody";

// Ported from upstream fix for usememos/memos#6839 (PR #6841): an archived
// memo body is read-only until restored, even for its creator. The fork has
// no drawing editor, so only the task toggle and body handlers are covered.

const mockState = vi.hoisted(() => ({
  isArchived: false,
  handlerReadonly: [] as boolean[],
}));

vi.mock("@/utils/i18n", () => ({
  useTranslate: () => (key: string) => key,
}));

vi.mock("@/hooks/useMemoQueries", () => ({
  useUpdateMemo: () => ({ mutate: vi.fn() }),
}));

vi.mock("@/components/MemoContent/MentionResolutionContext", () => ({
  useResolvedMentionUsernames: () => new Set<string>(),
}));

vi.mock("@/components/MemoContent/MemoMarkdownRenderer", () => ({
  MemoMarkdownRenderer: ({ content }: { content: string }) => <div>{content}</div>,
}));

vi.mock("@/components/MemoMetadata", () => ({
  AttachmentGallery: () => null,
  MemoMetadataRows: () => null,
}));

vi.mock("@/components/MemoReactionListView", () => ({
  MemoReactionListView: () => null,
}));

vi.mock("@/components/MemoView/hooks", () => ({
  useMemoHandlers: (options: { readonly: boolean }) => {
    mockState.handlerReadonly.push(options.readonly);
    return { handleMemoContentClick: vi.fn(), handleMemoContentDoubleClick: vi.fn() };
  },
}));

vi.mock("@/components/MemoView/MemoViewContext", () => ({
  useMemoViewContext: () => ({
    memo: { name: "memos/1", content: "- [ ] task", relations: [], attachments: [], reactions: [] },
    parentPage: "",
    showBlurredContent: false,
    blurred: false,
    isArchived: mockState.isArchived,
    readonly: false,
    openEditor: vi.fn(),
    openPreview: vi.fn(),
    toggleBlurVisibility: vi.fn(),
  }),
  useMemoViewDerived: () => ({
    isArchived: mockState.isArchived,
    readonly: false,
  }),
}));

describe("archived memos are read-only in the card body (#6839)", () => {
  it("disables the task checkbox for an archived memo", () => {
    mockState.isArchived = true;
    const { unmount } = render(<TaskListItem checked={undefined} node={undefined} />);
    expect(screen.getByRole("checkbox")).toHaveAttribute("aria-disabled", "true");
    unmount();

    mockState.isArchived = false;
    render(<TaskListItem checked={undefined} node={undefined} />);
    expect(screen.getByRole("checkbox")).not.toHaveAttribute("aria-disabled", "true");
  });

  it("locks the body handlers for an archived memo", () => {
    mockState.isArchived = true;
    mockState.handlerReadonly = [];
    const { unmount } = render(<MemoBody />);
    expect(mockState.handlerReadonly.at(-1)).toBe(true);
    unmount();

    mockState.isArchived = false;
    mockState.handlerReadonly = [];
    render(<MemoBody />);
    expect(mockState.handlerReadonly.at(-1)).toBe(false);
  });
});
