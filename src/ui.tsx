import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";

export type IconName =
  | "grid"
  | "menu"
  | "bag"
  | "chef"
  | "calendar"
  | "box"
  | "users"
  | "card"
  | "chart"
  | "qr"
  | "search"
  | "bell"
  | "plus"
  | "arrow"
  | "more"
  | "clock"
  | "trend"
  | "close"
  | "filter"
  | "download"
  | "settings"
  | "logout"
  | "star"
  | "heart"
  | "pin"
  | "check"
  | "chevron"
  | "fire"
  | "burger"
  | "pizza"
  | "rice"
  | "phone"
  | "globe"
  | "print"
  | "eye";

const paths: Record<IconName, React.ReactNode> = {
  heart: (
    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1 7.8 7.8 7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8Z" />
  ),
  pin: (
    <>
      <path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  fire: (
    <path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-7 0 3-2 4-2 4 0-5-4-8-4-8 1 6-4 7-4 11a7 7 0 0 0 7 7Z" />
  ),
  burger: (
    <>
      <path d="M3 9h18a9 6 0 0 0-18 0ZM3 17h18v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 13h18" />
      <path d="M9 6h.01M15 6h.01" />
    </>
  ),
  pizza: (
    <>
      <path d="m12 21-9-15a17 17 0 0 1 18 0l-9 15ZM5 9a14 14 0 0 1 14 0M10 12h.01m4 1h.01" />
    </>
  ),
  rice: (
    <>
      <path d="M3 12h18a9 8 0 0 1-18 0Zm5 9h8M8 8c-2-2 2-2 0-4m4 4c-2-2 2-2 0-4m4 4c-2-2 2-2 0-4" />
    </>
  ),
  phone: (
    <path d="M22 17v3c0 1-1 2-2 2C10 21 3 14 2 4c0-1 1-2 2-2h3l2 5-2 2c2 4 4 6 8 8l2-2 5 2Z" />
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3 12h18" />
    </>
  ),
  print: (
    <>
      <path d="M6 8V3h12v5M6 16H3V8h18v8h-3M6 13h12v8H6z" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Z" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  menu: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
      <circle cx="7" cy="6" r="1" />
      <circle cx="17" cy="12" r="1" />
    </>
  ),
  bag: (
    <>
      <path d="M6 8h12l1 13H5L6 8Z" />
      <path d="M9 9V6a3 3 0 0 1 6 0v3" />
    </>
  ),
  chef: (
    <>
      <path d="M6 10a4 4 0 0 1 2-7 4 4 0 0 1 4 2 4 4 0 0 1 7 3c0 2-1 3-3 4H7c-2 0-3-1-3-3" />
      <path d="M7 12v8h10v-8M8 17h8" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
    </>
  ),
  box: (
    <>
      <path d="m4 7 8-4 8 4-8 4-8-4Z" />
      <path d="m4 7 8 4 8-4v10l-8 4-8-4V7ZM12 11v10" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
    </>
  ),
  card: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20M6 15h4" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </>
  ),
  qr: (
    <>
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
      <path d="M15 14h2v2h-2zM19 14h2v4h-2zM14 19h4v2h-4zM20 20h1v1" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  arrow: <path d="m9 18 6-6-6-6" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  trend: (
    <>
      <path d="m3 17 6-6 4 4 8-9" />
      <path d="M15 6h6v6" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  filter: <path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z" />,
  download: (
    <>
      <path d="M12 3v12m0 0 4-4m-4 4-4-4" />
      <path d="M5 20h14" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H3v-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V3h4v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" />
    </>
  ),
  logout: (
    <>
      <path d="M10 17l5-5-5-5M15 12H3" />
      <path d="M14 3h7v18h-7" />
    </>
  ),
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />,
};

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

export function Logo() {
  return (
    <span className="brand">
      <svg className="brand-mark" width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="0.5" y="0.5" width="39" height="39" rx="10.5" fill="#A11524" stroke="#D94647" />
        <path
          d="M9 14v-3a2 2 0 0 1 2-2h3m12 0h3a2 2 0 0 1 2 2v3m0 12v3a2 2 0 0 1-2 2h-3m-12 0h-3a2 2 0 0 1-2-2v-3"
          fill="none"
          stroke="#FF9A75"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M12.5 25.5h15m-13.7-2.8a6.2 6.2 0 0 1 12.4 0m-6.2-6.2v-2.4"
          fill="none"
          stroke="#FFF6EB"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <span>
        Food<span>Sense</span>
      </span>
    </span>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  const label = String(children).toLowerCase();
  const tone = /^(ready|completed|in stock|paid|active|available|served)$/.test(label)
    ? "green"
    : /preparing|confirmed|reserved/.test(label)
      ? "blue"
      : /pending|low stock|occupied|unpaid/.test(label)
        ? "amber"
        : /cancelled|attention/.test(label)
          ? "red"
          : "gray";
  return (
    <span className={`badge ${tone}`}>
      <i />
      {children}
    </span>
  );
}

export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={"modal card" + (wide ? " modal-wide" : "")}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal-inner">
        <div className="modal-head">
          <h2 id={id}>{title}</h2>
          <button aria-label="Close" className="icon-btn" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty">
      <Icon name="box" size={28} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

export function SectionHead({
  title,
  caption,
  action,
}: {
  title: string;
  caption?: string;
  action?: ReactNode;
}) {
  return (
    <div className="card-head">
      <div>
        <h3>{title}</h3>
        {caption && <p>{caption}</p>}
      </div>
      {action}
    </div>
  );
}
