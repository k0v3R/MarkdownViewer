import type { ReactNode } from "react";

/**
 * Lucide glyphs shared by the viewer chrome (code-block header, table
 * toolbar). Path data mirrors ZCode's bundled lucide chunks byte-for-byte;
 * default rendered size 14px = ZCode's `size-3.5`.
 */

type IconProps = { size?: number };

const baseProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

/** Lucide `copy` — also the code-block copy button glyph. */
export function CopyIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

/** Lucide `check` — copied state. */
export function CheckIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/** Lucide `text-wrap` — the code-header wrap toggle glyph. */
export function WrapTextIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="m16 16-3 3 3 3" />
      <path d="M3 12h14.5a1 1 0 0 1 0 7H13" />
      <path d="M3 19h6" />
      <path d="M3 5h18" />
    </svg>
  );
}

/** Lucide `download` — table toolbar "Download CSV". */
export function DownloadIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M12 15V3" />
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5" />
    </svg>
  );
}

/** Lucide `maximize-2` — mermaid preview dialog fullscreen toggle. */
export function Maximize2Icon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M15 3h6v6" />
      <path d="m21 3-7 7" />
      <path d="m3 21 7-7" />
      <path d="M9 21H3v-6" />
    </svg>
  );
}

/** Lucide `x` — dialog close. */
export function XIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

/** Lucide `plus` — image zoom in. */
export function PlusIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  );
}

/** Lucide `minus` — image zoom out. */
export function MinusIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M5 12h14" />
    </svg>
  );
}

/** Lucide `chevron-down` — zoom dropdown trigger. */
export function ChevronDownIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/** Lucide `circle-minus` — mermaid zoom out. */
export function CircleMinusIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <circle cx="12" cy="12" r="10" />
      <path d="M8 12h8" />
    </svg>
  );
}

/** Lucide `circle-plus` — mermaid zoom in. */
export function CirclePlusIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <circle cx="12" cy="12" r="10" />
      <path d="M8 12h8" />
      <path d="M12 8v8" />
    </svg>
  );
}

/** Lucide `arrow-left` — image lightbox previous. */
export function ArrowLeftIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </svg>
  );
}

/** Lucide `arrow-right` — image lightbox next. */
export function ArrowRightIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

/** Lucide `loader-circle` — image loading placeholder. */
export function SpinnerIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}

/** Lucide `image-off` — image error placeholder. */
export function ImageOffIcon({ size = 14 }: IconProps): ReactNode {
  return (
    <svg {...baseProps} width={size} height={size}>
      <line x1="2" x2="22" y1="2" y2="22" />
      <path d="M10.41 10.41a2 2 0 1 1-2.83-2.83" />
      <line x1="13.5" x2="6" y1="13.5" y2="21" />
      <line x1="18" x2="21" y1="12" y2="15" />
      <path d="M3.59 3.59A1.99 1.99 0 0 0 3 5v14a2 2 0 0 0 2 2h14c.55 0 1.052-.22 1.41-.59" />
      <path d="M21 15V5a2 2 0 0 0-2-2H9" />
    </svg>
  );
}
