import "./globals.css";
import PWARegister from "../components/PWARegister";

export const metadata = {
  title: "SWESTRANGERS — Meet Someone Unexpected",
  description: "Anonymous conversations, random strangers, and multiplayer games.",
  applicationName: "SWESTRANGERS",
  keywords: ["anonymous chat", "random chat", "stranger chat", "SWESTRANGERS"],
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "SWE STRANGERS",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#090d18",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#090d18] text-slate-100 antialiased">
        <PWARegister />
        {children}
      </body>
    </html>
  );
}
