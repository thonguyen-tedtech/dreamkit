"use client";

import { useCallback, useMemo, useState } from "react";
import Image from "next/image";
import { useAuth } from "@/components/auth/auth-context";
import { ImageUploadButton } from "@/components/admin/image-upload-button";
import { ColorPicker } from "@/components/admin/color-picker";
import { Modal } from "@dreamkit/shared/components/ui/modal";
import { Button } from "@dreamkit/shared/components/ui/button";
import { Spinner } from "@dreamkit/shared/components/ui/spinner";
import { useToast } from "@dreamkit/shared/components/ui/toast-context";
import { useStore } from "@dreamkit/shared/components/store/store-context";
import { COLOR_META } from "@dreamkit/shared/lib/products";
import { validateProduct, type ProductFieldErrors } from "@dreamkit/shared/lib/product-admin";
import {
  createProductApi,
  deleteProductApi,
  resolveProductImage,
  updateProductApi,
  type ProductInput,
} from "@dreamkit/shared/lib/products-api";
import { formatPrice } from "@dreamkit/shared/lib/products";
import type { ColorKey, Product, ProductType } from "@dreamkit/shared/lib/types";
import { cn } from "@dreamkit/shared/lib/cn";

const EMPTY_PRODUCT: Product = {
  id: "",
  name: "",
  price: 210_000,
  category: "Set quần áo bóng đá",
  colors: ["black"],
  primaryColor: "black",
  image: "",
  images: [],
  type: "set",
  isNew: false,
  stock: 0,
  isPreOrder: false,
  collectionName: "",
  collectionPosition: undefined,
  collectionImages: [],
  videoUrl: "",
};

const COLOR_OPTIONS = Object.keys(COLOR_META) as ColorKey[];
const TYPE_OPTIONS: ProductType[] = ["set", "jersey", "polo"];

function toInput(product: Product): ProductInput {
  const images = (product.images ?? []).map((entry, index) => ({
    url: entry.url,
    color: entry.color,
    position: index,
  }));
  const collectionImages = (product.collectionImages ?? []).map((entry, index) => ({
    url: entry.url,
    color: entry.color,
    position: index,
  }));

  return {
    name: product.name,
    price: product.price,
    category: product.category,
    colors: product.colors,
    primaryColor: product.primaryColor,
    image: images[0]?.url ?? product.image,
    images,
    type: product.type,
    isNew: product.isNew,
    stock: product.stock,
    isPreOrder: product.isPreOrder,
    collectionName: product.collectionName,
    collectionPosition: product.collectionPosition,
    collectionImages,
    videoUrl: product.videoUrl,
  };
}

export function ProductManager() {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const { products, refreshProducts } = useStore();
  const [draft, setDraft] = useState<Product>(EMPTY_PRODUCT);
  const [originalId, setOriginalId] = useState<string | undefined>();
  const [errors, setErrors] = useState<ProductFieldErrors>({});
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newCollectionImageUrl, setNewCollectionImageUrl] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const isEditing = Boolean(originalId);

  const sortedProducts = useMemo(
    () => [...products].sort((a, b) => a.name.localeCompare(b.name, "vi")),
    [products],
  );

  function startCreate() {
    setDraft(EMPTY_PRODUCT);
    setOriginalId(undefined);
    setErrors({});
    setNewImageUrl("");
    setNewCollectionImageUrl("");
    setIsFormOpen(true);
  }

  function startEdit(product: Product) {
    setDraft(product);
    setOriginalId(product.id);
    setErrors({});
    setNewImageUrl("");
    setNewCollectionImageUrl("");
    setIsFormOpen(true);
  }

  const closeForm = useCallback(() => {
    if (!isSubmitting) {
      setIsFormOpen(false);
    }
  }, [isSubmitting]);

  /** Product colours, plus `current` if an image still uses a removed one. */
  function colorChoices(current?: ColorKey): ColorKey[] {
    const choices = COLOR_OPTIONS.filter((color) => draft.colors.includes(color));
    return current && !choices.includes(current) ? [...choices, current] : choices;
  }

  function updateDraft<K extends keyof Product>(field: K, value: Product[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function handleAddImage() {
    const url = newImageUrl.trim();
    if (!url) {
      return;
    }

    appendImage(url);
    setNewImageUrl("");
  }

  function appendImage(url: string) {
    setDraft((current) => {
      const images = [...(current.images ?? []), { url, color: current.primaryColor }];
      return { ...current, images, image: images[0].url };
    });
  }

  function updateImageColor(index: number, color: ColorKey) {
    setDraft((current) => {
      const images = (current.images ?? []).map((entry, i) =>
        i === index ? { ...entry, color } : entry,
      );
      return { ...current, images };
    });
  }

  function removeImage(index: number) {
    setDraft((current) => {
      const images = (current.images ?? []).filter((_, i) => i !== index);
      return { ...current, images, image: images[0]?.url ?? "" };
    });
  }

  function moveImage(index: number, direction: -1 | 1) {
    setDraft((current) => {
      const images = [...(current.images ?? [])];
      const target = index + direction;
      if (target < 0 || target >= images.length) {
        return current;
      }
      const temp = images[index];
      images[index] = images[target];
      images[target] = temp;
      return { ...current, images, image: images[0]?.url ?? "" };
    });
  }

  function handleAddCollectionImage() {
    const url = newCollectionImageUrl.trim();
    if (!url) {
      return;
    }

    appendCollectionImage(url);
    setNewCollectionImageUrl("");
  }

  function appendCollectionImage(url: string) {
    setDraft((current) => ({
      ...current,
      collectionImages: [
        ...(current.collectionImages ?? []),
        { url, color: current.primaryColor },
      ],
    }));
  }

  function updateCollectionImageColor(index: number, color: ColorKey) {
    setDraft((current) => {
      const collectionImages = (current.collectionImages ?? []).map((entry, i) =>
        i === index ? { ...entry, color } : entry,
      );
      return { ...current, collectionImages };
    });
  }

  function removeCollectionImage(index: number) {
    setDraft((current) => ({
      ...current,
      collectionImages: (current.collectionImages ?? []).filter((_, i) => i !== index),
    }));
  }

  function toggleColor(color: ColorKey) {
    setDraft((current) => {
      const hasColor = current.colors.includes(color);
      const colors = hasColor
        ? current.colors.filter((entry) => entry !== color)
        : [...current.colors, color];
      // Keep the primary colour one of the product's colours.
      const primaryColor =
        colors.length === 0 || colors.includes(current.primaryColor)
          ? current.primaryColor
          : colors[0];
      return { ...current, colors, primaryColor };
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken) {
      showToast("Bạn cần đăng nhập với quyền quản trị để thực hiện thao tác này.", "error");
      return;
    }

    const nextErrors = validateProduct(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    const input = toInput(draft);
    const result = originalId
      ? await updateProductApi(accessToken, originalId, input)
      : await createProductApi(accessToken, input);
    setIsSubmitting(false);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    await refreshProducts();
    showToast(isEditing ? "Đã cập nhật sản phẩm." : "Đã thêm sản phẩm mới.", "success");
    setIsFormOpen(false);
  }

  async function handleDelete(product: Product) {
    if (!accessToken) {
      showToast("Bạn cần đăng nhập với quyền quản trị để thực hiện thao tác này.", "error");
      return;
    }

    if (!window.confirm("Xoá sản phẩm này?")) {
      return;
    }

    setPendingId(product.id);
    const result = await deleteProductApi(accessToken, product.id);
    setPendingId(null);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    await refreshProducts();
    showToast("Đã xoá sản phẩm.", "success");
    if (originalId === product.id) {
      setIsFormOpen(false);
    }
  }

  async function handleTogglePreOrder(product: Product) {
    if (!accessToken) {
      showToast("Bạn cần đăng nhập với quyền quản trị để thực hiện thao tác này.", "error");
      return;
    }

    setTogglingId(product.id);
    const result = await updateProductApi(accessToken, product.id, {
      isPreOrder: !product.isPreOrder,
    });
    setTogglingId(null);

    if (!result.ok) {
      showToast(result.message, "error");
      return;
    }

    await refreshProducts();
    showToast(
      result.product.isPreOrder ? "Đã bật đặt trước." : "Đã tắt đặt trước.",
      "success",
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-foreground">Sản phẩm</h1>
          <p className="mt-2 text-sm text-muted">
            Quản lý danh mục sản phẩm hiển thị trên cửa hàng.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={startCreate}>
            Thêm sản phẩm
          </Button>
          <Button type="button" variant="ghost" onClick={() => void refreshProducts()}>
            Tải lại
          </Button>
        </div>
      </div>

      <section className="overflow-hidden rounded-card border border-border">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-border bg-surface text-xs uppercase tracking-label text-muted">
                <tr>
                  <th className="px-4 py-3">Sản phẩm</th>
                  <th className="px-4 py-3">Giá</th>
                  <th className="px-4 py-3">Tồn kho</th>
                  <th className="px-4 py-3">Loại</th>
                  <th className="px-4 py-3">Mới</th>
                  <th className="px-4 py-3">Đặt trước</th>
                  <th className="px-4 py-3">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {sortedProducts.map((product) => {
                  const isPending = pendingId === product.id;
                  const isToggling = togglingId === product.id;
                  return (
                    <tr key={product.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className="relative size-12 overflow-hidden rounded-card border border-border">
                            <Image
                              src={product.image}
                              alt={product.name}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          </div>
                          <div>
                            <p className="font-medium text-foreground">{product.name}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">{formatPrice(product.price)}</td>
                      <td className="px-4 py-4">{product.stock ?? "—"}</td>
                      <td className="px-4 py-4">{product.type}</td>
                      <td className="px-4 py-4">{product.isNew ? "Có" : "Không"}</td>
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={product.isPreOrder === true}
                          disabled={isToggling}
                          onClick={() => void handleTogglePreOrder(product)}
                          className={cn(
                            "inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-border transition-colors hover:cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
                            product.isPreOrder ? "bg-accent" : "bg-surface",
                          )}
                          aria-label={
                            product.isPreOrder
                              ? `Tắt đặt trước cho ${product.name}`
                              : `Bật đặt trước cho ${product.name}`
                          }
                        >
                          <span
                            className={cn(
                              "size-4 rounded-full bg-background shadow transition-transform",
                              product.isPreOrder ? "translate-x-6" : "translate-x-1",
                            )}
                          />
                        </button>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(product)}
                            className="text-xs font-medium uppercase tracking-label text-foreground underline-offset-4 hover:cursor-pointer hover:underline"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => void handleDelete(product)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-label text-muted underline-offset-4 hover:cursor-pointer hover:text-foreground hover:underline disabled:opacity-50"
                          >
                            {isPending ? <Spinner className="size-3" /> : null}
                            Xoá
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
      </section>

      <Modal
        isOpen={isFormOpen}
        onClose={closeForm}
        size="lg"
        title={isEditing ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm"}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={closeForm} disabled={isSubmitting}>
              Huỷ
            </Button>
            <Button type="submit" form="product-form" disabled={isSubmitting}>
              {isSubmitting ? <Spinner /> : null}
              {isEditing ? "Lưu thay đổi" : "Thêm sản phẩm"}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
            <Field label="Tên sản phẩm" error={errors.name}>
              <input
                value={draft.name}
                onChange={(event) => updateDraft("name", event.target.value)}
                className={INPUT_CLASS}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Giá (VND)" error={errors.price}>
                <input
                  type="number"
                  min={0}
                  value={draft.price}
                  onChange={(event) => updateDraft("price", Number(event.target.value))}
                  className={INPUT_CLASS}
                />
              </Field>
              <Field label="Tồn kho" error={errors.stock}>
                <input
                  type="number"
                  min={0}
                  value={draft.stock ?? 0}
                  onChange={(event) => updateDraft("stock", Number(event.target.value))}
                  className={INPUT_CLASS}
                />
              </Field>
            </div>
            <Field label="Danh mục" error={errors.category}>
              <input
                value={draft.category}
                onChange={(event) => updateDraft("category", event.target.value)}
                className={INPUT_CLASS}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tên bộ sưu tập" error={errors.collectionName}>
                <input
                  value={draft.collectionName ?? ""}
                  onChange={(event) => updateDraft("collectionName", event.target.value)}
                  className={INPUT_CLASS}
                />
              </Field>
              <Field label="Vị trí bộ sưu tập" error={errors.collectionPosition}>
                <input
                  type="number"
                  min={0}
                  value={draft.collectionPosition ?? ""}
                  onChange={(event) =>
                    updateDraft(
                      "collectionPosition",
                      event.target.value === "" ? undefined : Number(event.target.value),
                    )
                  }
                  className={INPUT_CLASS}
                />
              </Field>
            </div>
            <Field label="Link video" error={errors.videoUrl}>
              <input
                type="url"
                placeholder="https://www.tiktok.com/@dreamkit/video/..."
                value={draft.videoUrl ?? ""}
                onChange={(event) => updateDraft("videoUrl", event.target.value)}
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Màu sắc" error={errors.colors} group>
              <ColorPicker
                label="Màu sắc"
                multiple
                options={COLOR_OPTIONS}
                value={draft.colors}
                onChange={toggleColor}
              />
            </Field>
            <Field label="Màu chính" error={errors.primaryColor} group>
              {draft.colors.length > 0 ? (
                <ColorPicker
                  label="Màu chính"
                  options={colorChoices(draft.primaryColor)}
                  value={draft.primaryColor}
                  onChange={(color) => updateDraft("primaryColor", color)}
                />
              ) : (
                <p className="text-sm text-muted">Chọn màu sắc trước.</p>
              )}
            </Field>
            <Field label="Hình ảnh sản phẩm" error={errors.images} group>
              <div className="flex flex-col gap-3">
                {(draft.images ?? []).map((entry, index) => (
                  <div
                    key={`${entry.url}-${index}`}
                    className="flex items-center gap-3 rounded-card border border-border p-3"
                  >
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-card border border-border">
                      <Image
                        src={resolveProductImage(entry.url)}
                        alt=""
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    </div>
                    <ColorPicker
                      label="Màu của ảnh"
                      size="sm"
                      options={colorChoices(entry.color)}
                      value={entry.color}
                      onChange={(color) => updateImageColor(index, color)}
                      className="flex-1"
                    />
                    {index === 0 ? (
                      <span className="shrink-0 text-xs uppercase tracking-label text-muted">
                        Ảnh bìa
                      </span>
                    ) : null}
                    <div className="flex shrink-0 flex-col">
                      <button
                        type="button"
                        onClick={() => moveImage(index, -1)}
                        disabled={index === 0}
                        aria-label="Đưa lên trước"
                        className="text-muted hover:cursor-pointer hover:text-foreground disabled:opacity-30"
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(index, 1)}
                        disabled={index === (draft.images?.length ?? 0) - 1}
                        aria-label="Đưa xuống sau"
                        className="text-muted hover:cursor-pointer hover:text-foreground disabled:opacity-30"
                      >
                        ▼
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      className="shrink-0 text-xs font-medium uppercase tracking-label text-muted underline-offset-4 hover:cursor-pointer hover:text-foreground hover:underline"
                    >
                      Xoá
                    </button>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <input
                    type="url"
                    placeholder="Dán URL ảnh, hoặc tải ảnh lên →"
                    value={newImageUrl}
                    onChange={(event) => setNewImageUrl(event.target.value)}
                    className={cn(INPUT_CLASS, "min-w-48 flex-1")}
                  />
                  <Button type="button" variant="outline" onClick={handleAddImage}>
                    Thêm
                  </Button>
                  <ImageUploadButton onUploaded={appendImage} />
                </div>
              </div>
            </Field>
            <Field label="Ảnh bộ sưu tập" error={errors.collectionImages} group>
              <div className="flex flex-col gap-3">
                {(draft.collectionImages ?? []).map((entry, index) => (
                  <div
                    key={`${entry.url}-${index}`}
                    className="flex items-center gap-3 rounded-card border border-border p-3"
                  >
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-card border border-border">
                      <Image
                        src={resolveProductImage(entry.url)}
                        alt=""
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    </div>
                    <ColorPicker
                      label="Màu của ảnh"
                      size="sm"
                      options={colorChoices(entry.color)}
                      value={entry.color}
                      onChange={(color) => updateCollectionImageColor(index, color)}
                      className="flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => removeCollectionImage(index)}
                      className="shrink-0 text-xs font-medium uppercase tracking-label text-muted underline-offset-4 hover:cursor-pointer hover:text-foreground hover:underline"
                    >
                      Xoá
                    </button>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <input
                    type="url"
                    placeholder="Dán URL ảnh, hoặc tải ảnh lên →"
                    value={newCollectionImageUrl}
                    onChange={(event) => setNewCollectionImageUrl(event.target.value)}
                    className={cn(INPUT_CLASS, "min-w-48 flex-1")}
                  />
                  <Button type="button" variant="outline" onClick={handleAddCollectionImage}>
                    Thêm
                  </Button>
                  <ImageUploadButton onUploaded={appendCollectionImage} />
                </div>
              </div>
            </Field>
            <Field label="Loại" error={errors.type}>
              <select
                value={draft.type}
                onChange={(event) =>
                  updateDraft("type", event.target.value as ProductType)
                }
                className={INPUT_CLASS}
              >
                {TYPE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={draft.isNew}
                onChange={(event) => updateDraft("isNew", event.target.checked)}
                className="size-4 rounded border-border"
              />
              Đánh dấu là sản phẩm mới
            </label>
          </form>
      </Modal>
    </div>
  );
}

const INPUT_CLASS =
  "h-11 w-full rounded-card border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-foreground disabled:opacity-50";

/**
 * Labelled form row. Use `group` for rows holding several buttons (colour
 * pickers, image lists): a wrapping <label> would forward clicks on its text
 * to the first button inside.
 */
function Field({
  label,
  error,
  group = false,
  children,
}: {
  label: string;
  error?: string;
  group?: boolean;
  children: React.ReactNode;
}) {
  const Wrapper = group ? "div" : "label";
  return (
    <Wrapper className="flex flex-col gap-2">
      <span className="text-xs font-medium uppercase tracking-label text-muted">
        {label}
      </span>
      {children}
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
    </Wrapper>
  );
}
