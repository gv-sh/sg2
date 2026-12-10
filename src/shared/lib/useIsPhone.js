// True on screens narrower than the md breakpoint (768px), and updates when that changes.
import { useEffect, useState } from 'react';

const QUERY = '(max-width: 767px)';

export const isPhoneNow = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;

export const useIsPhone = () => {
  const [phone, setPhone] = useState(isPhoneNow);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(QUERY);
    const onChange = () => setPhone(mq.matches);
    onChange();
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else mq.addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else mq.removeListener(onChange);
    };
  }, []);
  return phone;
};
