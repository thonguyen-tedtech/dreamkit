import Image from "next/image";
import { Modal } from "@dreamkit/shared/components/ui/modal";

const SIZES = ["S", "M", "L", "XL", "XXL"] as const;

const ROWS: ReadonlyArray<{ label: string; values: readonly string[] }> = [
  { label: "Chiều cao (cm)", values: ["157-165", "162-168", "166-173", "170-178", ">175"] },
  { label: "Cân nặng (kg)", values: ["52-62", "60-70", "67-76", "74-82", ">80"] },
  { label: "Dài áo (cm)", values: ["68", "70", "72", "74", "76"] },
  { label: "Rộng ngực (cm)", values: ["48", "50", "52", "54", "56"] },
];

const TITLE = "Bảng size quần áo bóng đá Dream Kit";

interface SizeChartDialogProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** The jersey size chart (height, weight, length, chest per size) in a dialog. */
export function SizeChartDialog({ isOpen, onClose }: SizeChartDialogProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={TITLE} size="lg" hideTitle>
      <div className="flex flex-col items-center gap-5 pt-2 text-center sm:gap-6">
        <Image src="/images/logo.png" alt="" width={140} height={84} className="h-14 w-auto sm:h-16" />
        <div className="flex flex-col items-center gap-3">
          <p aria-hidden="true" className="text-lg font-extrabold uppercase leading-tight text-forest sm:text-2xl">
            {TITLE}
          </p>
          <span aria-hidden="true" className="h-1 w-20 rounded-full bg-gold-strong" />
        </div>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border-2 border-forest sm:mt-8">
        <table className="w-full min-w-[36rem] table-fixed border-collapse whitespace-nowrap text-center tracking-normal text-sm tabular-nums text-foreground sm:text-base">
          <caption className="sr-only">{TITLE}</caption>
          <thead>
            <tr>
              <td className="sticky left-0 z-10 w-32 bg-forest sm:w-[28%]" />
              {SIZES.map((size) => (
                <th
                  key={size}
                  scope="col"
                  className="border-l-2 border-forest bg-gold-strong px-2 py-3 text-base font-extrabold text-white sm:text-lg"
                >
                  {size}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.label} className="border-t-2 border-forest bg-white">
                <th scope="row" className="sticky left-0 z-10 bg-white px-3 py-3 text-left font-bold text-forest shadow-[2px_0_0_var(--color-forest)] sm:px-4">
                  {row.label}
                </th>
                {row.values.map((value, index) => (
                  <td key={SIZES[index]} className="border-l-2 border-forest px-2 py-3">
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-center text-xs text-muted sm:hidden">Vuốt ngang để xem đủ các size.</p>
    </Modal>
  );
}
