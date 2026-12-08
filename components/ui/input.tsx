import { Icon } from "./icon";

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  variant?: "hero" | "well";
  leadingIcon?: string;
};

const variantClasses = {
  hero:
    "h-14 pl-[52px] pr-md text-body-lg text-on-surface placeholder:text-secondary bg-surface-container-lowest rounded-sm border border-outline-variant focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 focus:border-primary transition-all",
  well:
    "min-h-10 pl-10 pr-4 py-2 text-body-md text-on-surface placeholder:text-secondary bg-surface-container-low rounded-sm border border-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary transition-all shadow-inner",
};

export function Input({
  variant = "hero",
  leadingIcon,
  className = "",
  ...props
}: InputProps) {
  return (
    <div className="relative w-full flex items-center">
      {leadingIcon ? (
        <Icon
          name={leadingIcon}
          className={`absolute top-1/2 -translate-y-1/2 z-10 ${
            variant === "hero" ? "left-md text-outline" : "left-3 text-on-surface-variant"
          }`}
        />
      ) : null}
      <input className={`w-full border border-outline-variant ${variantClasses[variant]} ${className}`} {...props} />
    </div>
  );
}
