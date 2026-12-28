import type { HtmlBlock } from '@/types/db'
import { sanitizeBlockHtml } from '@/components/store/sanitize-html'

/** HTML block authored in the CMS. Sanitised so a staff account cannot inject scripts. */
export function HtmlBlockView({ block }: { block: HtmlBlock }) {
  return (
    <section
      className="mx-auto max-w-6xl px-4 py-6 sm:px-6"
      dangerouslySetInnerHTML={{ __html: sanitizeBlockHtml(block.raw) }}
    />
  )
}
