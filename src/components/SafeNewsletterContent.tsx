import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import {
  analyzeNewsletterHtmlDom,
  isSkippableAudioBoilerplate,
} from '../services/newsletterAudioService';

interface SafeNewsletterContentProps {
  htmlBody?: string;
  textBody?: string;
  fallbackSnippet?: string;
  activeBlockIndex?: number | null;
}

const SKIPPED_TAGS = new Set([
  'script',
  'style',
  'noscript',
  'iframe',
  'object',
  'embed',
  'form',
  'input',
  'button',
  'select',
  'textarea',
  'svg',
  'canvas',
  'meta',
  'link',
  'head',
  'title',
]);

function isSafeLinkHref(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const lower = trimmed.toLowerCase();
    if (lower.startsWith('mailto:')) return trimmed;
    const url = new URL(trimmed);
    if (url.protocol === 'https:' || url.protocol === 'http:') {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function isSafeImageSrc(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol === 'https:' || url.protocol === 'http:') {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function isLikelyTrackingPixel(el: Element, src: string): boolean {
  const widthAttr = el.getAttribute('width');
  const heightAttr = el.getAttribute('height');
  const w = widthAttr ? parseInt(widthAttr, 10) : NaN;
  const h = heightAttr ? parseInt(heightAttr, 10) : NaN;
  if ((Number.isFinite(w) && w <= 4) || (Number.isFinite(h) && h <= 4)) {
    return true;
  }
  if (/track|pixel|open\.gif|spacer|1x1|beacon/i.test(src)) {
    return true;
  }
  return false;
}

const SafeNewsletterImage: React.FC<{ src: string; alt: string }> = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span className="my-3 flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-600">
        <ImageOff className="w-4 h-4 shrink-0 text-slate-400" />
        <span>{alt || 'Newsletter image unavailable'}</span>
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt || 'Newsletter illustration'}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="my-3 max-w-full h-auto rounded-2xl border border-slate-200 block"
    />
  );
};

const ACTIVE_BLOCK_HIGHLIGHT_CLASS =
  'bg-amber-50 ring-2 ring-amber-300 rounded-xl px-2.5 py-1.5 -mx-2.5 transition-colors';

function renderDomNode(
  node: ChildNode,
  key: string,
  elementIndexMap: WeakMap<Element, number>,
  activeBlockIndex: number | null | undefined
): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (SKIPPED_TAGS.has(tag)) {
    return null;
  }

  const styleAttr = (el.getAttribute('style') ?? '').toLowerCase();
  if (
    styleAttr.includes('display:none') ||
    styleAttr.includes('display: none') ||
    styleAttr.includes('visibility:hidden') ||
    styleAttr.includes('visibility: hidden') ||
    /opacity\s*:\s*0(?:\.0+)?(?:\s*;|\s*$)/i.test(styleAttr) ||
    /font-size\s*:\s*0(?:px|pt|em|rem)?(?:\s*;|\s*$)/i.test(styleAttr)
  ) {
    return null;
  }

  const blockIndex = elementIndexMap.get(el);
  const isActiveBlock =
    blockIndex !== undefined &&
    activeBlockIndex !== null &&
    activeBlockIndex !== undefined &&
    blockIndex === activeBlockIndex;
  const highlightClass = isActiveBlock ? ACTIVE_BLOCK_HIGHLIGHT_CLASS : '';

  const children = Array.from(el.childNodes)
    .map((child, idx) => renderDomNode(child, `${key}-${idx}`, elementIndexMap, activeBlockIndex))
    .filter((c) => c !== null && c !== undefined);

  switch (tag) {
    case 'br':
      return <br key={key} />;
    case 'hr':
      return <hr key={key} className="my-5 border-slate-200" />;
    case 'h1':
      return (
        <h2
          key={key}
          data-newsletter-block={blockIndex}
          className={`text-xl sm:text-2xl font-extrabold text-slate-900 mt-5 mb-2.5 leading-snug ${highlightClass}`}
        >
          {children}
        </h2>
      );
    case 'h2':
      return (
        <h3
          key={key}
          data-newsletter-block={blockIndex}
          className={`text-lg sm:text-xl font-bold text-slate-900 mt-5 mb-2 leading-snug ${highlightClass}`}
        >
          {children}
        </h3>
      );
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
      return (
        <h4
          key={key}
          data-newsletter-block={blockIndex}
          className={`text-base sm:text-lg font-bold text-slate-900 mt-4 mb-1.5 ${highlightClass}`}
        >
          {children}
        </h4>
      );
    case 'p':
      if (children.length === 0) return null;
      return (
        <p
          key={key}
          data-newsletter-block={blockIndex}
          className={`my-3 text-base text-slate-800 leading-relaxed ${highlightClass}`}
        >
          {children}
        </p>
      );
    case 'blockquote':
      return (
        <blockquote
          key={key}
          data-newsletter-block={blockIndex}
          className={`my-4 p-4 rounded-2xl border leading-relaxed italic ${
            isActiveBlock
              ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-300 text-slate-900 transition-colors'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          {children}
        </blockquote>
      );
    case 'ul':
      return (
        <ul key={key} className="my-3 pl-5 list-disc space-y-1.5 text-base text-slate-800">
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol key={key} className="my-3 pl-5 list-decimal space-y-1.5 text-base text-slate-800">
          {children}
        </ol>
      );
    case 'li':
      return (
        <li
          key={key}
          data-newsletter-block={blockIndex}
          className={`leading-relaxed ${highlightClass}`}
        >
          {children}
        </li>
      );
    case 'strong':
    case 'b':
      return (
        <strong key={key} className="font-bold text-slate-900">
          {children}
        </strong>
      );
    case 'em':
    case 'i':
      return (
        <em key={key} className="italic">
          {children}
        </em>
      );
    case 'u':
      return (
        <u key={key} className="underline underline-offset-2">
          {children}
        </u>
      );
    case 's':
    case 'del':
      return <s key={key}>{children}</s>;
    case 'code':
      return (
        <code key={key} className="px-1.5 py-0.5 rounded bg-slate-100 text-sm font-mono text-slate-800">
          {children}
        </code>
      );
    case 'pre':
      return (
        <pre
          key={key}
          data-newsletter-block={blockIndex}
          className={`my-4 p-3.5 rounded-2xl text-sm font-mono text-slate-800 overflow-x-auto ${
            isActiveBlock ? 'bg-amber-50 ring-2 ring-amber-300 transition-colors' : 'bg-slate-100'
          }`}
        >
          {children}
        </pre>
      );
    case 'a': {
      const safeHref = isSafeLinkHref(el.getAttribute('href'));
      if (!safeHref) return <React.Fragment key={key}>{children}</React.Fragment>;
      return (
        <a
          key={key}
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="text-teal-800 font-semibold underline underline-offset-2 hover:text-teal-950 break-words"
        >
          {children}
        </a>
      );
    }
    case 'img': {
      const safeSrc = isSafeImageSrc(el.getAttribute('src'));
      if (!safeSrc || isLikelyTrackingPixel(el, safeSrc)) return null;
      const alt = (el.getAttribute('alt') ?? '').trim();
      return <SafeNewsletterImage key={key} src={safeSrc} alt={alt} />;
    }
    case 'figure':
      return (
        <figure key={key} className="my-4">
          {children}
        </figure>
      );
    case 'figcaption':
      return (
        <figcaption key={key} className="mt-1.5 text-xs text-slate-500">
          {children}
        </figcaption>
      );
    case 'table':
      return (
        <div key={key} className="my-3 space-y-2">
          {children}
        </div>
      );
    case 'thead':
    case 'tbody':
    case 'tfoot':
    case 'tr':
    case 'td':
    case 'th':
    case 'div':
    case 'section':
    case 'article':
    case 'header':
    case 'footer':
    case 'main':
    case 'center':
      if (children.length === 0) return null;
      return (
        <div
          key={key}
          data-newsletter-block={blockIndex}
          className={`space-y-2 ${highlightClass}`}
        >
          {children}
        </div>
      );
    case 'span':
    case 'font':
    case 'small':
    case 'label':
      return <span key={key}>{children}</span>;
    default:
      if (children.length === 0) return null;
      return <React.Fragment key={key}>{children}</React.Fragment>;
  }
}

export const SafeNewsletterContent: React.FC<SafeNewsletterContentProps> = ({
  htmlBody,
  textBody,
  fallbackSnippet,
  activeBlockIndex = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const renderedHtmlNodes = useMemo(() => {
    if (!htmlBody || typeof window === 'undefined' || typeof DOMParser === 'undefined') {
      return null;
    }
    const { doc, analysis } = analyzeNewsletterHtmlDom(htmlBody);
    if (!doc) return null;

    const bodyNodes = Array.from(doc.body.childNodes)
      .map((node, index) =>
        renderDomNode(node, `nl-node-${index}`, analysis.elementIndexMap, activeBlockIndex)
      )
      .filter((node) => node !== null && node !== undefined);
    return bodyNodes.length > 0 ? bodyNodes : null;
  }, [htmlBody, activeBlockIndex]);

  useEffect(() => {
    if (activeBlockIndex === null || activeBlockIndex === undefined || !containerRef.current) {
      return;
    }
    const target = containerRef.current.querySelector(
      `[data-newsletter-block="${activeBlockIndex}"]`
    );
    if (target instanceof HTMLElement) {
      target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeBlockIndex]);

  if (renderedHtmlNodes) {
    return (
      <div ref={containerRef} className="space-y-2 break-words">
        {renderedHtmlNodes}
      </div>
    );
  }

  const plainContent = (textBody || fallbackSnippet || '').trim();
  if (!plainContent) {
    return (
      <p className="text-base text-slate-600">
        No readable text or images were included in this newsletter email.
      </p>
    );
  }

  let speakBlockCursor = 0;
  const plainParagraphs = plainContent
    .split(/\n{2,}/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para) => {
      const normalized = para.replace(/\s+/g, ' ').trim();
      const blockIndex = !isSkippableAudioBoilerplate(normalized) ? speakBlockCursor++ : undefined;
      return { para, blockIndex };
    });

  return (
    <div ref={containerRef} className="space-y-3">
      {plainParagraphs.map(({ para, blockIndex }, idx) => {
        const isActive =
          blockIndex !== undefined &&
          activeBlockIndex !== null &&
          activeBlockIndex !== undefined &&
          blockIndex === activeBlockIndex;
        return (
          <p
            key={idx}
            data-newsletter-block={blockIndex}
            className={`text-base text-slate-800 leading-relaxed whitespace-pre-line ${
              isActive ? ACTIVE_BLOCK_HIGHLIGHT_CLASS : ''
            }`}
          >
            {para}
          </p>
        );
      })}
    </div>
  );
};
