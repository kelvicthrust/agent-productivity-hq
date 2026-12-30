import { Button, type ButtonProps } from '@astryxdesign/core/Button';

export function ReviewButton({ className = '', ...props }: Omit<ButtonProps, 'size' | 'variant'>) {
  return (
    <Button
      {...props}
      size="sm"
      variant="secondary"
      className={`w-fit max-w-full max-[719px]:min-h-11 ${className}`}
    />
  );
}
