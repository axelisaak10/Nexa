import "./globals.css";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/context/ToastContext";
import { FavoritesProvider } from "@/context/FavoritesContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DiscountPopup from "@/components/DiscountPopup";
import PwaRegister from "@/components/PwaRegister";
import PwaInstallBanner from "@/components/PwaInstallBanner";
import MobileSensorsRuntime from "@/components/MobileSensorsRuntime";
import MobileBottomNav from "@/components/MobileBottomNav";
import SupportChatWidget from "@/components/SupportChatWidget";
import WatchCartSync from "@/components/WatchCartSync";
import DbStatusBanner from "@/components/DbStatusBanner";
import NetworkStatusBanner from "@/components/NetworkStatusBanner";

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#C85A2A",
};

export const metadata = {
  title: "Nexa — Objetos que ganan su lugar",
  description: "Descubre mobiliario, cerámica, textiles e iluminación de diseño. Piezas seleccionadas por la honestidad de sus materiales y trabajo artesanal. Nexa — objetos curados para la vida moderna.",
  keywords: "Nexa, muebles, cerámica, textiles, iluminación, decoración, diseño, artesanal, premium",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Nexa",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#C85A2A" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Nexa" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
      </head>
      <body>
        <AuthProvider>
          <ToastProvider>
            <CartProvider>
              <FavoritesProvider>
                <PwaRegister />
                <MobileSensorsRuntime />
                <WatchCartSync />
                <DbStatusBanner />
                <NetworkStatusBanner />
                <div className="app-shell" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
                  <Header />
                  <main className="main-content" style={{ flexGrow: 1, paddingTop: '60px' }}>
                    {children}
                  </main>
                  <PwaInstallBanner />
                  <Footer />
                  <DiscountPopup />
                  <SupportChatWidget />
                  <MobileBottomNav />
                </div>
              </FavoritesProvider>
            </CartProvider>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
