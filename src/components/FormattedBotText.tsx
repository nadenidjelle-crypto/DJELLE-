import React from 'react';

interface FormattedBotTextProps {
  text: string;
}

function renderInlineFormatting(line: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[13px] text-slate-800"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts;
}

export const FormattedBotText: React.FC<FormattedBotTextProps> = ({ text }) => {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];
  let blockKey = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    elements.push(
      <ul key={`list-${blockKey++}`} className="my-2 space-y-1.5 pl-4 text-slate-700">
        {listItems.map((item, idx) => (
          <li key={idx} className="list-disc leading-relaxed">
            {renderInlineFormatting(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
      flushList();
      const content = line.replace(/^#{1,3}\s+/, '');
      elements.push(
        <h4
          key={`h-${blockKey++}`}
          className="mt-3 mb-1 font-display text-sm font-semibold text-slate-900 first:mt-0"
        >
          {renderInlineFormatting(content)}
        </h4>
      );
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ') || /^\d+\.\s+/.test(line)) {
      const content = line.replace(/^([-*]|\d+\.)\s+/, '');
      listItems.push(content);
      continue;
    }

    flushList();
    elements.push(
      <p key={`p-${blockKey++}`} className="my-1.5 leading-relaxed text-slate-700 first:mt-0 last:mb-0">
        {renderInlineFormatting(line)}
      </p>
    );
  }

  flushList();

  return <div className="text-[14.5px]">{elements}</div>;
};
