import React from 'react';

interface AppIconProps {
  appId: string;
  size?: number;
  customIcon?: string;
  className?: string;
}

export function KaitoOsCrest({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#111114" stroke="#DC2626" strokeWidth="1.75" />
      <path d="M13 10.5V29.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M26.5 11.5L15.5 20L27 28.5" stroke="#DC2626" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function OsAppIcon({ appId, size = 44, customIcon, className = '' }: AppIconProps) {
  if (customIcon) {
    if (customIcon.startsWith('data:image/') || customIcon.startsWith('https://') || customIcon.startsWith('http://')) {
      return (
        <img
          src={customIcon}
          alt=""
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          className={`shrink-0 rounded-[22%] object-cover bg-[#18181B] shadow-md ${className}`}
          style={{ width: size, height: size }}
        />
      );
    }
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-[22%] bg-[#1A1A20] border border-white/10 text-white shadow-md select-none ${className}`}
        style={{ width: size, height: size, fontSize: Math.round(size * 0.48) }}
      >
        {customIcon.slice(0, 2)}
      </div>
    );
  }

  const wrap = (content: React.ReactNode) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={`shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] ${className}`}
      aria-hidden="true"
    >
      {content}
    </svg>
  );

  switch (appId) {
    // ── Authentic brand icons ────────────────────────────────────────────────
    case 'kaito-abema':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#000000" />
          <path d="M12 31L20.5 14L29 31H24.6L20.5 22.4L16.4 31H12Z" fill="#FFFFFF" />
          <path d="M27.5 17H36L31.5 26H36V31H27.5V22.5L31.4 22.5L27.5 17Z" fill="#00C853" />
          <rect x="10" y="34.5" width="28" height="2" rx="1" fill="#FFFFFF" opacity="0.22" />
        </>,
      );

    case 'kaito-instagram':
      return wrap(
        <>
          <defs>
            <linearGradient id="kaito-ig-grad" x1="6" y1="44" x2="42" y2="4" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEDA75" />
              <stop offset="28%" stopColor="#FA7E1E" />
              <stop offset="56%" stopColor="#D62976" />
              <stop offset="82%" stopColor="#962FBF" />
              <stop offset="100%" stopColor="#4F5BD5" />
            </linearGradient>
          </defs>
          <rect width="48" height="48" rx="11.5" fill="url(#kaito-ig-grad)" />
          <rect x="10.5" y="10.5" width="27" height="27" rx="7.5" stroke="#FFFFFF" strokeWidth="2.8" />
          <circle cx="24" cy="24" r="6.5" stroke="#FFFFFF" strokeWidth="2.8" />
          <circle cx="32.2" cy="15.8" r="1.9" fill="#FFFFFF" />
        </>,
      );

    case 'kaito-line':
      return wrap(
        <>
          <rect width="48" height="48" rx="11.5" fill="#06C755" />
          <path
            d="M24 9.5C14.887 9.5 7.5 15.512 7.5 22.928c0 6.645 5.873 12.212 13.803 13.252.537.116 1.269.354 1.454.815.166.417.109 1.071.054 1.493l-.234 1.413c-.072.417-.331 1.632 1.429.891 1.761-.742 9.499-5.595 12.96-9.58C39.351 28.575 40.5 25.9 40.5 22.928 40.5 15.512 33.113 9.5 24 9.5Z"
            fill="#FFFFFF"
          />
          <text
            x="24"
            y="26.5"
            textAnchor="middle"
            fill="#06C755"
            fontSize="10"
            fontWeight="800"
            fontFamily="Arial, Helvetica, sans-serif"
            letterSpacing="-0.3"
          >
            LINE
          </text>
        </>,
      );

    case 'kaito-nico':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#18181B" />
          <path d="M18 11L22.5 16M30 11L25.5 16" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="10" y="16" width="28" height="20" rx="3.5" fill="#FFFFFF" />
          <rect x="15.5" y="36" width="3.2" height="3.2" rx="1" fill="#FFFFFF" />
          <rect x="29.3" y="36" width="3.2" height="3.2" rx="1" fill="#FFFFFF" />
          <rect x="13" y="19" width="22" height="14" rx="1.8" fill="#252529" />
          <circle cx="19.5" cy="25.5" r="1.7" fill="#FFFFFF" />
          <circle cx="28.5" cy="25.5" r="1.7" fill="#FFFFFF" />
        </>,
      );

    case 'kaito-bili':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#FB7299" />
          <path d="M16.5 12L21.5 16.5M31.5 12L26.5 16.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="10.5" y="16.5" width="27" height="19.5" rx="4.5" stroke="#FFFFFF" strokeWidth="2.6" />
          <path d="M18.5 23.5L18.5 27.5M29.5 23.5L29.5 27.5" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M21 30.2C22.4 31.6 25.6 31.6 27 30.2" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </>,
      );

    case 'kaito-tube':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#181214" stroke="#DC2626" strokeWidth="1.2" />
          <rect x="8.5" y="13.5" width="31" height="21" rx="6" fill="#E11D2E" />
          <path d="M21 19.2L30 24L21 28.8V19.2Z" fill="#FFFFFF" />
        </>,
      );

    case 'kaito-music':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#111114" />
          <circle cx="24" cy="24" r="15" fill="#DC2626" />
          <circle cx="24" cy="24" r="10.5" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.9" />
          <path d="M21 19L29 24L21 29V19Z" fill="#FFFFFF" />
        </>,
      );

    case 'iptv':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <rect x="9" y="14" width="30" height="20" rx="3" stroke="#E4E4E7" strokeWidth="2.2" />
          <path d="M17 38H31" stroke="#E4E4E7" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M24 34V38" stroke="#E4E4E7" strokeWidth="2.2" />
          <circle cx="17" cy="24" r="2.2" fill="#DC2626" />
          <path d="M22.5 21.5H33M22.5 26.5H29.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </>,
      );

    case 'kaito-downloader':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#16161A" />
          <path d="M24 11V28M24 28L17.5 21.5M24 28L30.5 21.5" stroke="#F97316" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 31V35C12 36.1 12.9 37 14 37H34C35.1 37 36 36.1 36 35V31" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
        </>,
      );

    case 'kaito-unblock':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#0A1428" stroke="#3B82F6" strokeWidth="1.2" />
          <circle cx="24" cy="24" r="12.5" stroke="#60A5FA" strokeWidth="2.2" />
          <ellipse cx="24" cy="24" rx="5.5" ry="12.5" stroke="#93C5FD" strokeWidth="1.8" />
          <path d="M12 24H36" stroke="#93C5FD" strokeWidth="1.8" />
        </>,
      );

    // ── Standard kaito-os red × black icons ──────────────────────────────────
    case 'kaito-search':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <circle cx="22" cy="21" r="9.5" stroke="#FFFFFF" strokeWidth="2.8" />
          <path d="M29 28.5L36.5 36" stroke="#DC2626" strokeWidth="3.4" strokeLinecap="round" />
        </>,
      );

    case 'kaito-app':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#DC2626" />
          <path d="M24 12L14 35M24 12L34 35M17.5 28H30.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </>,
      );

    case 'kaito-studio':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" stroke="#DC2626" strokeWidth="1.2" />
          <path d="M19 16L11.5 24L19 32" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M29 16L36.5 24L29 32" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M26 13.5L22 34.5" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" />
        </>,
      );

    case 'kaito-games':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <rect x="9" y="16" width="30" height="17" rx="8.5" stroke="#FFFFFF" strokeWidth="2.4" />
          <path d="M16.5 21.5V27.5M13.5 24.5H19.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="30" cy="23" r="1.7" fill="#DC2626" />
          <circle cx="33.5" cy="26" r="1.7" fill="#FFFFFF" />
        </>,
      );

    case 'kaito-tools':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <path d="M15 33L28 20" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <path d="M26 14L34 22L31 25L23 17L26 14Z" fill="#DC2626" />
          <rect x="12" y="13" width="8" height="3" rx="1.5" fill="#A1A1AA" />
          <rect x="12" y="18.5" width="5.5" height="3" rx="1.5" fill="#A1A1AA" />
        </>,
      );

    case 'kaito-drop':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <path d="M24 33V16M24 16L18 22M24 16L30 22" stroke="#DC2626" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13 31V35C13 36.1 13.9 37 15 37H33C34.1 37 35 36.1 35 35V31" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        </>,
      );

    case 'kaito-paste':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <rect x="13" y="11" width="22" height="27" rx="3" stroke="#FFFFFF" strokeWidth="2.2" />
          <rect x="19" y="9" width="10" height="4.5" rx="1.5" fill="#DC2626" />
          <path d="M18 20H30M18 25.5H30M18 31H25" stroke="#D4D4D8" strokeWidth="2" strokeLinecap="round" />
        </>,
      );

    case 'kaito-mail':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <rect x="9.5" y="14.5" width="29" height="19" rx="3" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M10.5 16L24 26L37.5 16" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </>,
      );

    case 'kaito-short':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <path d="M20.5 27.5L27.5 20.5" stroke="#DC2626" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M24 17.5L27.5 14C30 11.5 34 11.5 36 14C38 16 38 20 35.5 22.5L32 26" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M24 30.5L20.5 34C18 36.5 14 36.5 12 34C10 32 10 28 12.5 25.5L16 22" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        </>,
      );

    case 'kaito-link':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <circle cx="24" cy="17" r="5" fill="#DC2626" />
          <rect x="12" y="25.5" width="24" height="4" rx="2" fill="#FFFFFF" />
          <rect x="12" y="32.5" width="24" height="4" rx="2" fill="#A1A1AA" />
        </>,
      );

    case 'kaito-translate':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <path d="M12 16H26M19 13V16M23.5 16C22 22.5 18 26.5 13 28.5M15.5 21C17.5 24 21 26.5 24.5 28" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M26 35L31 23L36 35M27.8 31.5H34.2" stroke="#DC2626" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        </>,
      );

    case 'kaito-wiki':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <text x="24" y="31" textAnchor="middle" fill="#FFFFFF" fontSize="22" fontWeight="700" fontFamily="Georgia, serif">
            W
          </text>
          <rect x="15" y="35.5" width="18" height="2" rx="1" fill="#DC2626" />
        </>,
      );

    case 'kaito-dict':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <path d="M14 12H33V36H14C12.9 36 12 35.1 12 34V14C12 12.9 12.9 12 14 12Z" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M17 12V36" stroke="#DC2626" strokeWidth="2.2" />
          <path d="M21 19H29M21 24H29M21 29H26" stroke="#D4D4D8" strokeWidth="2" strokeLinecap="round" />
        </>,
      );

    case 'kaito-settings':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#141418" />
          <circle cx="24" cy="24" r="5" stroke="#DC2626" strokeWidth="2.6" />
          <path d="M24 11V14.5M24 33.5V37M11 24H14.5M33.5 24H37M14.8 14.8L17.3 17.3M30.7 30.7L33.2 33.2M33.2 14.8L30.7 17.3M17.3 30.7L14.8 33.2" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
        </>,
      );

    case 'kaito-owner':
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#181214" stroke="#DC2626" strokeWidth="1.5" />
          <path d="M24 11L35 15.5V24C35 30.5 30.3 35.3 24 37.5C17.7 35.3 13 30.5 13 24V15.5L24 11Z" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M20 24L23 27L29 21" stroke="#DC2626" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </>,
      );

    default:
      return wrap(
        <>
          <rect width="48" height="48" rx="11" fill="#18181B" stroke="#DC2626" strokeWidth="1.2" />
          <rect x="14" y="14" width="20" height="20" rx="5" stroke="#FFFFFF" strokeWidth="2.2" />
          <circle cx="24" cy="24" r="3" fill="#DC2626" />
        </>,
      );
  }
}
