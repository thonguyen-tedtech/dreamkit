"use client";

import { useRef, useState } from "react";
import { Spinner } from "@dreamkit/shared/components/ui/spinner";
import { useToast } from "@dreamkit/shared/components/ui/toast-context";
import { ALLOWED_UPLOAD_TYPES, uploadImageApi } from "@dreamkit/shared/lib/uploads-api";
import { cn } from "@dreamkit/shared/lib/cn";
import { useAuth } from "@/components/auth/auth-context";

interface ImageUploadButtonProps {
  /** Called once per successfully uploaded file, in selection order. */
  onUploaded: (url: string) => void;
  className?: string;
}

/**
 * Picks one or more images and uploads them to R2 through the API, handing
 * each public URL back to the form. Failures are reported per file.
 */
export function ImageUploadButton({ onUploaded, className }: ImageUploadButtonProps) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) {
      return;
    }
    if (!accessToken) {
      showToast("Bạn cần đăng nhập với quyền quản trị để tải ảnh.", "error");
      return;
    }

    const selected = Array.from(files);
    setProgress({ done: 0, total: selected.length });
    let uploaded = 0;

    for (const [index, file] of selected.entries()) {
      const result = await uploadImageApi(accessToken, file);
      if (result.ok) {
        onUploaded(result.url);
        uploaded += 1;
      } else {
        showToast(`${file.name}: ${result.message}`, "error");
      }
      setProgress({ done: index + 1, total: selected.length });
    }

    setProgress(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    if (uploaded > 0) {
      showToast(`Đã tải lên ${uploaded} ảnh.`, "success");
    }
  }

  const isUploading = progress !== null;

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED_UPLOAD_TYPES.join(",")}
        multiple
        hidden
        onChange={(event) => void handleFiles(event.target.files)}
      />
      <button
        type="button"
        disabled={isUploading}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-foreground px-4 text-xs font-medium uppercase tracking-label text-background transition-opacity hover:cursor-pointer hover:opacity-85 disabled:cursor-wait disabled:opacity-60",
          className,
        )}
      >
        {isUploading ? (
          <>
            <Spinner />
            {progress.done}/{progress.total}
          </>
        ) : (
          "Tải ảnh lên"
        )}
      </button>
    </>
  );
}
