
import "./globals.css";

export const metadata = {
  title: "SWESTRANGERS — Meet Someone Unexpected",
  description:
    "Anonymous conversations, random strangers, and multiplayer games.",
  applicationName: "SWESTRANGERS",
  keywords: [
    "anonymous chat",
    "random chat",
    "stranger chat",
    "SWESTRANGERS",
  ],
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#090d18",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#090d18] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
