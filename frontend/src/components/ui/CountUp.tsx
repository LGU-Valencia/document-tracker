import { useCountUp, type UseCountUpOptions } from '@/hooks/useCountUp';

interface CountUpProps extends UseCountUpOptions {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

/** Locally re-rendering wrapper around `useCountUp` for dashboard numbers. */
export function CountUp({ value, prefix = '', suffix = '', className, ...options }: CountUpProps) {
  const display = useCountUp(value, options);
  return (
    <span className={className}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}
