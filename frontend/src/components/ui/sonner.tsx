import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/**
 * Notifications as small paper scrolls that unroll from the top-left corner
 * (see `.atlas-scroll` in styles.css). They stay for 10s; clicking anywhere on
 * one dismisses it (the close button is stretched invisibly over the scroll).
 */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      position="top-left"
      duration={10_000}
      closeButton
      expand
      gap={12}
      offset={{ top: 72, left: 16 }}
      mobileOffset={{ top: 64, left: 12, right: 12 }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: "atlas-scroll flex w-[var(--width)] items-start gap-3 px-5 pb-4 pt-6 text-sm text-foreground",
          title: "font-display text-base font-semibold leading-snug",
          description: "mt-0.5 text-muted-foreground",
          icon: "mt-0.5 shrink-0 [&_svg]:h-4 [&_svg]:w-4",
          success: "[&_[data-icon]]:text-success",
          error: "[&_[data-icon]]:text-destructive",
          warning: "[&_[data-icon]]:text-coral",
          info: "[&_[data-icon]]:text-primary",
          closeButton:
            "absolute inset-0 z-[1] cursor-pointer rounded-sm bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg]:hidden",
          actionButton:
            "relative z-[2] ml-auto shrink-0 rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground",
          cancelButton: "relative z-[2] shrink-0 rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
