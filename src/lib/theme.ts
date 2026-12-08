import type { ThemeMode } from "@/types/tutor";

export function getThemeStyles(theme: ThemeMode = "light") {
  const isDark = theme === "dark";

  return {
    isDark,
    islandClass: isDark
      ? "border border-white/[0.08] bg-[#232329] text-[#e3e3e8] shadow-[0_0_0_1px_rgba(255,255,255,0.05),0_4px_16px_rgba(0,0,0,0.45)]"
      : "border border-black/[0.06] bg-white text-[#1b1b1f] shadow-[0_0_0_1px_rgba(0,0,0,0.03),0_1px_4px_rgba(0,0,0,0.06),0_6px_16px_rgba(0,0,0,0.04)]",
    borderSubtle: isDark ? "border-white/[0.08]" : "border-black/[0.06]",
    mutedText: isDark ? "text-[#9b9ba8]" : "text-[#6b6b7b]",
    toolBtnClass: isDark
      ? "text-[#e3e3e8] hover:bg-[#2e2d39]"
      : "text-[#1b1b1f] hover:bg-[#f1f0ff]",
    activeToolBtnClass: isDark
      ? "bg-[#403e6a] text-[#a8a5ff]"
      : "bg-[#e0dfff] text-[#030064]",
    iconBtnClass: isDark
      ? "text-[#9b9ba8] hover:bg-[#2e2d39] hover:text-[#e3e3e8]"
      : "text-[#6b6b7b] hover:bg-[#f1f0ff] hover:text-[#1b1b1f]",
    dividerClass: isDark ? "bg-white/[0.1]" : "bg-[#e8e7f4]",
  };
}
