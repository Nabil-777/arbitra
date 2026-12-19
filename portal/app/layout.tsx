import type { Metadata } from "next";
import { Roboto_Flex, Source_Serif_4 } from "next/font/google";
import "./styles/m3-colors.css";
import "./styles/m3-system.css";
import "./styles/m3-components.css";
import "./styles/app.css";

const roboto = Roboto_Flex({ subsets: ["latin"], variable: "--font-roboto-flex", display: "swap" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-source-serif", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Arbitra", template: "%s · Arbitra" },
  description: "Portail de revue des sinistres",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${roboto.variable} ${serif.variable}`}>
      <head>
        {/* Material Symbols, subset to the icons the portal uses. */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0..1,0&icon_names=arrow_back,bolt,description,edit_document,error,expand_more,gavel,gpp_maybe,logout,mic,person_search,photo_camera,receipt_long,request_quote,task_alt,timeline,check,close,link&display=block"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
