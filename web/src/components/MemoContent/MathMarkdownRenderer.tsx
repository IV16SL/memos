import "katex/contrib/mhchem";
import "katex/dist/katex.min.css";
import { remarkCurrencySafeMath } from "@/utils/remark-plugins/remark-currency-safe-math";
import { MemoMarkdownRendererCore, type MemoMarkdownRendererProps } from "./MemoMarkdownRenderer";
import { rehypeKatex } from "./rehypeKatex";

const MathMarkdownRenderer = (props: MemoMarkdownRendererProps) => (
  <MemoMarkdownRendererCore
    {...props}
    mathRemarkPlugins={[remarkCurrencySafeMath]}
    mathRehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
  />
);

export default MathMarkdownRenderer;
