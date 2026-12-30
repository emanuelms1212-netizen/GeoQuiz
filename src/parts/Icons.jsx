const S = ({ children, size = 22 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
export const Close = () => <S><path d="M6 6l12 12M18 6L6 18" /></S>
export const Back = () => <S><path d="M15 5l-7 7 7 7" /></S>
export const SoundOn = () => <S><path d="M4 10v4h3l5 4V6L7 10H4zM16 9.2a4 4 0 010 5.6M18.6 6.6a7.6 7.6 0 010 10.8" /></S>
export const SoundOff = () => <S><path d="M4 10v4h3l5 4V6L7 10H4zM16.5 9.5l5 5M21.5 9.5l-5 5" /></S>
export const Out = () => <S size={16}><path d="M9 5H5v14h14v-4M13 4h7v7M20 4l-9 9" strokeWidth="2.2" /></S>
export const Tick = () => <S size={18}><path d="M5 12.5l4.5 4.5L19 7.5" strokeWidth="2.6" /></S>
export const Cross = () => <S size={18}><path d="M7 7l10 10M17 7L7 17" strokeWidth="2.6" /></S>
export const Heart = ({ on }) => <svg viewBox="0 0 24 24" width="20" height="20" className={on ? 'heart' : 'heart is-lost'} aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0112 7.4a4.2 4.2 0 017.5 2.4C19.5 15.4 12 20 12 20z" /></svg>
export const Play = () => <S><path d="M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></S>
export const Review = () => <S><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4h4M12 8v4.5l3 2" /></S>
export const You = () => <S><path d="M5 4h14v16H5zM9 15c.6-1.6 5.400-1.600 6 0M12 11.500a2 2 0 100-4 2 2 0 000 4z" /></S>
