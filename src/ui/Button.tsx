import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";
import { dangerButton, ghostButton, primaryButton, secondaryButton } from "./styles";

const VARIANTS = { primary: primaryButton, secondary: secondaryButton, danger: dangerButton, ghost: ghostButton };

export function Button({ variant = "primary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }) {
  return <button className={`${VARIANTS[variant]} ${className}`} {...props} />;
}

export function ButtonLink({ to, variant = "primary", className = "", children, state }: { to: string; variant?: keyof typeof VARIANTS; className?: string; children: ReactNode; state?: unknown }) {
  return (
    <Link to={to} state={state} className={`${VARIANTS[variant]} ${className}`}>
      {children}
    </Link>
  );
}
