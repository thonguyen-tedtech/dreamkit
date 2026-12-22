import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { AuthModalProvider } from "@dreamkit/shared/components/auth/auth-modal-provider";
import { StoreProvider } from "@dreamkit/shared/components/store/store-provider";
import { ToastProvider } from "@dreamkit/shared/components/ui/toast-provider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  variable: "--font-playfair",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Admin — Dreamkit",
  description: "Quản trị sản phẩm và đơn hàng Dreamkit.",
  robots: { index: false, follow: false },
  icons: {
    icon: [
      { url: "/images/favicon.ico" },
      { url: "/images/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/images/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/images/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={`${inter.variable} ${playfair.variable}`}>
      <body className="min-h-screen antialiased">
        <ToastProvider>
          <AuthModalProvider>
            <StoreProvider>{children}</StoreProvider>
          </AuthModalProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
