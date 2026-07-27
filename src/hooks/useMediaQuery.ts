import { useEffect, useState } from 'react'

/**
 * Theo dõi một media query. Dùng cho các trường hợp CSS không xử lý được,
 * ví dụ phải đổi cấu trúc JSX (sidebar cố định trên desktop vs drawer trên mobile).
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false
  )

  useEffect(() => {
    const mql = window.matchMedia(query)
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches)
    setMatches(mql.matches)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [query])

  return matches
}

/** Breakpoint lg của Tailwind — mốc chuyển giữa drawer và sidebar cố định */
export const DESKTOP_QUERY = '(min-width: 1024px)'
