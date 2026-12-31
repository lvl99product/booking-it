interface BrandLogoProps {
  variant?: 'mark' | 'app-icon';
  size?: number;
  inkColor?: string;
  ribbonColor?: string;
  pageColor?: string;
  className?: string;
}

/**
 * no folded corners — Open book + bookmark ribbon emblem.
 * - `mark`: Crisp open-book line mark in Ink Blue with Bookmark Red ribbon.
 * - `app-icon`: Rounded Ink Blue square with Warm Paper book outline & Bookmark Red ribbon.
 */
export function BrandLogo({
  variant = 'mark',
  size = 24,
  inkColor = '#162335',
  ribbonColor = '#D34E36',
  pageColor = '#FAF6F0',
  className,
}: BrandLogoProps) {
  if (variant === 'app-icon') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="15" fill={inkColor} />
        {/* Outer book cover */}
        <path
          d="M12.5 22.5H16.5M47.5 22.5H51.5M12.5 22.5V45.5H27.5C29.4 45.5 30.8 46.5 32 47.8C33.2 46.5 34.6 45.5 36.5 45.5H51.5V22.5"
          stroke={pageColor}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Open pages */}
        <path
          d="M16.5 18.5C23 18.5 28.5 20.5 32 24.2C35.5 20.5 41 18.5 47.5 18.5V41.5C41 41.5 35.5 43.3 32 46.6C28.5 43.3 23 41.5 16.5 41.5V18.5Z"
          stroke={pageColor}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Center spine */}
        <line
          x1="32"
          y1="24.2"
          x2="32"
          y2="46.6"
          stroke={pageColor}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        {/* Bookmark Red ribbon */}
        <path
          d="M36.5 20.6L42.2 19.3V51.8L39.35 48.6L36.5 51.8V20.6Z"
          fill={ribbonColor}
          stroke={inkColor}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Outer book cover */}
      <path
        d="M6.5 17H11.5M52.5 17H57.5M6.5 17V47.5H26.2C28.7 47.5 30.5 48.8 32 50.5C33.5 48.8 35.3 47.5 37.8 47.5H57.5V17"
        stroke={inkColor}
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Open pages */}
      <path
        d="M11.5 11.5C20 11.5 27.2 14.2 32 19.2C36.8 14.2 44 11.5 52.5 11.5V42.2C44 42.2 36.8 44.6 32 49C27.2 44.6 20 42.2 11.5 42.2V11.5Z"
        stroke={inkColor}
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      {/* Center spine */}
      <line
        x1="32"
        y1="19.2"
        x2="32"
        y2="49"
        stroke={inkColor}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      {/* Bookmark Red ribbon */}
      <path
        d="M38.2 14.5L45.8 12.7V56.8L42 52.6L38.2 56.8V14.5Z"
        fill={ribbonColor}
        stroke={inkColor}
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}
