import type { Metadata } from "next";
import { Noto_Sans_Arabic, Roboto_Flex, Source_Serif_4 } from "next/font/google";
import { LOCALE_META, getMessages } from "@/lib/i18n";
import { getLocale } from "@/lib/locale.server";
import "./styles/m3-colors.css";
import "./styles/m3-system.css";
import "./styles/m3-components.css";
import "./styles/app.css";

const roboto = Roboto_Flex({ subsets: ["latin"], variable: "--font-roboto-flex", display: "swap" });
const arabic = Noto_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600", "700"], variable: "--font-noto-arabic", display: "swap" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-source-serif", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const m = getMessages(locale);
  return {
    title: { default: "Arbitra", template: "%s · Arbitra" },
    description: m.appDescription,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const dir = LOCALE_META[locale].dir;

  return (
    <html lang={locale} dir={dir} className={`${roboto.variable} ${arabic.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("arbitra-theme");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);}}catch(e){}})();`,
          }}
        />
        {/* Material Symbols Rounded, subset to the icons the portal uses. */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0..1,0&icon_names=add,admin_panel_settings,analytics,arrow_back,auto_awesome,bolt,check,check_circle,chevron_right,close,content_copy,dark_mode,delete,description,download,edit_document,error,expand_more,gavel,gpp_maybe,inbox,info,key,light_mode,link,login,logout,mic,open_in_new,person_search,photo_camera,receipt_long,request_quote,shield,task_alt,timeline,upload_file,verified_user,visibility,visibility_off,webhook,zoom_in&display=block"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
