import Image from "next/image";
import { cn } from "@dreamkit/shared/lib/cn";
import type { CatalogueItem } from "@dreamkit/shared/lib/types";
import styles from "./catalogue.module.css";

interface CatalogueImageProps {
  readonly item: CatalogueItem;
  readonly priority?: boolean;
  readonly onOpen?: (item: CatalogueItem) => void;
}

export function CatalogueImage({ item, priority = false, onOpen }: CatalogueImageProps) {
  return (
    <figure className={cn("group relative aspect-square overflow-hidden rounded-card", styles.card)}>
      <Image
        src={item.image}
        alt={item.alt}
        fill
        priority={priority}
        sizes="(min-width: 100rem) 22rem, (min-width: 68rem) 23vw, (min-width: 48rem) 30vw, 45vw"
        className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
      />
      <button
        type="button"
        onClick={() => onOpen?.(item)}
        aria-label={`Xem toàn màn hình: ${item.alt}`}
        className="absolute inset-0 cursor-zoom-in hover:cursor-pointer"
      >
        <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-background/80 text-foreground opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M9 3H4v5M15 3h5v5M9 21H4v-5M15 21h5v-5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </button>
    </figure>
  );
}
