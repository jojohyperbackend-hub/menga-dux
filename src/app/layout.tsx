import type { Metadata } from "next";
import "@/app/styles/globals.css";

export const metadata: Metadata = {
  title: "menga-dux — baca manga kapan saja",
  description: "Baca manga favoritmu kapan saja dan di mana saja. Data manga dari komiku.org dengan rating komunitas.",
  keywords: ["manga", "baca manga", "komiku", "menga-dux"],
  authors: [{ name: "menga-dux" }],
  openGraph: {
    title: "menga-dux",
    description: "Baca manga favoritmu kapan saja",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className="bg-white text-[#1A1A2E] antialiased">
        {children}
      </body>
    </html>
  );
}