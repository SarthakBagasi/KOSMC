import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { Toaster } from "sonner";
import { isClerkConfigured } from "@/lib/auth";
import { SmoothScroll } from "@/components/SmoothScroll";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "KOSMC Stream — Independent Cinema & Creator OTT",
    template: "%s · KOSMC Stream",
  },
  description:
    "A cinematic OTT video streaming platform where independent creators publish originals and audiences discover unforgettable stories.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const clerkReady = isClerkConfigured();

  const inner = (
    <>
      <SmoothScroll />
      {children}
      <Toaster
        theme="dark"
        position="bottom-right"
        toastOptions={{
          style: {
            background: "#14171C",
            border: "1px solid #232833",
            color: "#F8FAFC",
          },
        }}
      />
    </>
  );

  return (
    <html lang="en" className={`${inter.variable} dark`}>
      <body className="min-h-screen bg-[#0B0D10] font-sans text-slate-50 antialiased selection:bg-blue-500/30 selection:text-blue-200">
        {clerkReady ? (
          <ClerkProvider
            afterSignOutUrl="/"
            appearance={{
              variables: {
                colorPrimary: "#FFFFFF",
                colorPrimaryForeground: "#0B0D10",
                colorBackground: "#101319",
                colorInput: "#0B0D10",
                colorInputForeground: "#F8FAFC",
                colorForeground: "#F8FAFC",
                colorMutedForeground: "#94A3B8",
                colorDanger: "#F87171",
                colorSuccess: "#34D399",
                colorWarning: "#FBBF24",
                fontFamily: "var(--font-inter), Inter, sans-serif",
                borderRadius: "0.875rem",
              },
              elements: {
                modalBackdrop: "bg-black/65 backdrop-blur-sm",
                modalCloseButton:
                  "text-slate-400 hover:text-white hover:bg-white/[0.08] rounded-full transition-colors",
                cardBox:
                  "bg-[#101319] border border-white/[0.1] rounded-3xl shadow-[0_32px_90px_rgba(0,0,0,0.85)] overflow-hidden",
                card: "bg-[#101319] border border-white/[0.08] shadow-2xl rounded-2xl",
                navbar:
                  "bg-[#0C0F14] border-r border-white/[0.06] px-4 py-6",
                navbarButton:
                  "text-slate-400 hover:text-white hover:bg-white/[0.06] rounded-xl text-sm font-medium transition-colors data-[active=true]:bg-white/[0.09] data-[active=true]:text-white",
                navbarButtonIcon: "text-slate-400",
                navbarMobileMenuButton:
                  "text-slate-300 hover:text-white hover:bg-white/[0.08] rounded-xl",
                scrollBox: "bg-[#101319]",
                pageScrollBox: "bg-[#101319] px-6 py-6 sm:px-8",
                headerTitle: "text-white font-semibold tracking-tight",
                headerSubtitle: "text-slate-400 text-sm",
                profileSection: "border-b border-white/[0.06] py-5",
                profileSectionTitle: "border-b border-white/[0.06] pb-3",
                profileSectionTitleText:
                  "text-xs font-semibold uppercase tracking-wider text-slate-400",
                profileSectionPrimaryButton:
                  "text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                profileSectionItem: "text-slate-200",
                userPreviewMainIdentifier: "text-white font-semibold",
                userPreviewSecondaryIdentifier: "text-slate-400 text-xs",
                badge:
                  "bg-white/[0.06] border border-white/[0.1] text-slate-300 text-[10px] font-medium rounded-full px-2 py-0.5",
                formButtonPrimary:
                  "bg-white hover:bg-blue-50 text-[#0B0D10] font-semibold rounded-full shadow-none transition-colors",
                formButtonReset:
                  "text-slate-300 hover:text-white hover:bg-white/[0.08] rounded-full transition-colors",
                formFieldLabel: "text-xs font-medium text-slate-300",
                formFieldInput:
                  "bg-[#0B0D10] border border-white/[0.1] text-white placeholder:text-slate-500 rounded-xl focus:border-blue-400/60 focus:ring-0",
                socialButtonsBlockButton:
                  "bg-white/[0.04] border border-white/[0.1] text-white hover:bg-white/[0.08] rounded-xl transition-colors",
                dividerLine: "bg-white/[0.08]",
                dividerText: "text-slate-500 text-xs",
                footerActionLink: "text-blue-400 hover:text-blue-300 font-medium",
                footer: "bg-[#0C0F14] border-t border-white/[0.06]",
                accordionTriggerButton:
                  "text-slate-200 hover:bg-white/[0.04] rounded-xl",
                menuList:
                  "bg-[#14171C] border border-white/[0.1] rounded-2xl shadow-2xl",
                menuItem:
                  "text-slate-200 hover:bg-white/[0.06] hover:text-white rounded-xl",
              },
            }}
          >
            {inner}
          </ClerkProvider>
        ) : (
          inner
        )}
      </body>
    </html>
  );
}
