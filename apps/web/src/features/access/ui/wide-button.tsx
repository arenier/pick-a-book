import { Button, cn, type ButtonProps } from '@pick-a-book/shared-ui';

import { useArrivalFocus } from './use-arrival-focus';

/** A button of these screens: full width, and taller when its words wrap in a large font. */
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
