type P = { size?: number; color?: string };
const base = (size: number) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true as const });

export const MicIcon = ({ size = 20, color = 'currentColor' }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" /></svg>
);
export const SendIcon = ({ size = 20, color = 'currentColor' }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5" /><path d="M6 11l6-6 6 6" /></svg>
);
export const PinIcon = ({ size = 18, color = 'currentColor' }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg>
);
export const BackIcon = ({ size = 16, color = 'currentColor' }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="M11 6l-6 6 6 6" /></svg>
);
export const CheckCircle = ({ size = 20 }: P) => (
  <svg {...base(size)}><circle cx="12" cy="12" r="10" fill="var(--success)" /><path d="M7.5 12.5l3 3 6-6.5" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const PhoneIcon = ({ size = 18, color = 'currentColor' }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>
);
export const GlobeIcon = ({ size = 18, color = 'currentColor' }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></svg>
);
export const MapIcon = ({ size = 18, color = 'currentColor' }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" /><path d="M9 4v14M15 6v14" /></svg>
);
export const ScooterIcon = ({ size = 18, color = 'currentColor' }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="17" r="3" /><circle cx="18" cy="17" r="3" /><path d="M9 17h6l-3-8h4" /></svg>
);
export const ChiliIcon = ({ size = 18, color = 'currentColor' }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M14 4c0 2 2 2 2 4" /><path d="M16 8c2 1 4 4 3 8-1 5-7 6-11 4C5 18 4 15 5 13c2 2 5 1 6-1 1-3 2-4 5-4z" /></svg>
);
export const SlidersIcon = ({ size = 14, color = 'currentColor' }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
);
export const KeyboardIcon = ({ size = 18, color = 'currentColor' }: P) => (
  <svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10" /></svg>
);
export const PotIllustration = () => (
  <svg width="112" height="70" viewBox="0 0 112 70" role="img" aria-label="A sealed dum pot">
    <rect x="22" y="4" width="68" height="9" rx="4.5" fill="var(--secondary)" />
    <rect x="50" y="0" width="12" height="8" rx="3" fill="var(--secondary)" />
    <path d="M10 18h92c0 30-18 48-46 48S10 48 10 18z" fill="var(--secondary-container)" stroke="var(--secondary)" strokeWidth="2" />
    <path d="M16 18h80" stroke="var(--accent)" strokeWidth="2.5" strokeDasharray="2 5" strokeLinecap="round" />
  </svg>
);
