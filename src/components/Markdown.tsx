import type { ReactNode } from 'react'
import { parseMarkdown, type Inline } from '../lib/markdown'

const inline = (parts: Inline[]): ReactNode =>
  parts.map((p, i) => {
    if (p.style === 'bold') return <strong key={i}>{p.text}</strong>
    if (p.style === 'code') return <code key={i}>{p.text}</code>
    return p.text
  })

export default function Markdown({ source }: { source: string }) {
  return (
    <div className="markdown">
      {parseMarkdown(source).map((block, i) => {
        if (block.type === 'heading') return <h3 key={i}>{inline(block.content)}</h3>
        if (block.type === 'paragraph') return <p key={i}>{inline(block.content)}</p>
        if (block.type === 'list') {
          const List = block.ordered ? 'ol' : 'ul'
          return (
            <List key={i}>
              {block.items.map((item, j) => (
                <li key={j}>{inline(item)}</li>
              ))}
            </List>
          )
        }
        return (
          // Leveä taulukko vierii omassa laatikossaan, ei koko sivu
          <div key={i} className="markdown-table">
            <table>
              <thead>
                <tr>
                  {block.header.map((cell, j) => (
                    <th key={j}>{inline(cell)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, j) => (
                  <tr key={j}>
                    {row.map((cell, k) => (
                      <td key={k}>{inline(cell)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      })}
    </div>
  )
}
