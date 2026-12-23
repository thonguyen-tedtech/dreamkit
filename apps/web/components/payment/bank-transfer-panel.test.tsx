import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BankTransferPanel } from "./bank-transfer-panel";

vi.mock("qrcode", () => ({
  default: { toDataURL: vi.fn().mockResolvedValue("data:image/png;base64,QR") },
}));
vi.mock("@dreamkit/shared/components/ui/toast-context", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

const payment = {
  bankName: "Vietcombank",
  accountNumber: "0123456789",
  accountName: "CONG TY DREAMKIT",
  amount: 420000,
  transferContent: "DK 12345 67890",
  qrPayload: "000201010212...",
};

describe("BankTransferPanel", () => {
  it("renders the QR from the payload and the transfer details", async () => {
    render(<BankTransferPanel payment={payment} orderHash="DK-12345-67890" />);

    const qr = await screen.findByRole("img", { name: /VietQR/ });
    expect(qr.getAttribute("src")).toBe("data:image/png;base64,QR");
    expect(screen.getByText("Vietcombank")).toBeTruthy();
    expect(screen.getByText("0123456789")).toBeTruthy();
    expect(screen.getByText("DK 12345 67890")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Tải mã QR" }).getAttribute("download")).toBe(
        "dreamkit-DK-12345-67890.png",
      ),
    );
  });

  it("offers copy buttons for account, amount and content", () => {
    render(<BankTransferPanel payment={payment} orderHash="DK-1" />);
    expect(screen.getAllByRole("button", { name: /Sao chép/ })).toHaveLength(3);
  });
});
