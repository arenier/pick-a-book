import { useArrivalFocus } from '../lib/use-arrival-focus.js';
import { cn } from '../lib/cn.js';
import { Button, type ButtonProps } from './button.js';

/** A full-width button for words that may wrap: it grows with them, in a large font for one. */
export function WideButton({ className, ...props }: ButtonProps) {
  return (
    <Button className={cn('h-auto min-h-11 w-full whitespace-normal', className)} {...props} />
  );
}

/** The same, for one that takes the place of the button the user has just pressed. */
export function ArrivingButton(props: ButtonProps) {
  const button = useArrivalFocus<HTMLButtonElement>();

  return <WideButton ref={button} {...props} />;
}
