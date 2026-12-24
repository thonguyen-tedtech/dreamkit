import { Button } from "@dreamkit/shared/components/ui/button";

interface RefreshButtonProps {
  readonly label: string;
  readonly onClick: () => void;
  readonly variant?: "ghost" | "outline";
}

export function RefreshButton({ label, onClick, variant = "ghost" }: RefreshButtonProps) {
  return (
    <Button type="button" variant={variant} size="icon" aria-label={label} title={label} onClick={onClick}>
      <svg
        aria-hidden="true"
        className="size-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 3v5h-5M3 21v-5h5" />
        <path d="M3 12a9 9 0 0 1 15.7-6L21 8M3 16l2.3 2A9 9 0 0 0 21 12" />
      </svg>
    </Button>
  );
}
