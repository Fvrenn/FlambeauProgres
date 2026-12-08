import type { ComponentProps } from "react";

import { ScrollShadow, Spacer, cn } from "@heroui/react";
import Image from "next/image";

import Sidebar, { SidebarItem, SidebarNavItemClassNames } from "./sidebar";
import ContextSwitcher from "./ContextSwitcher";
import { BugReportNavLink } from "./BugReportNavLink";

import { siteConfig } from "@/config/site";
import { BUG_REPORT_NAV_ITEM } from "@/config/navigation";

type SidebarContentProps = Pick<
  ComponentProps<typeof ContextSwitcher>,
  "compte" | "espaces" | "etapesSuivies"
> & {
  sidebarItems: SidebarItem[];
  cleActive: string;
  isCompact?: boolean;
  onItemSelect?: (key: string) => void;
  navItemClassNames: SidebarNavItemClassNames;
  contextSwitcherClassName?: string;
};

export const SidebarContent = ({
  compte,
  espaces,
  etapesSuivies,
  sidebarItems,
  cleActive,
  isCompact,
  onItemSelect,
  navItemClassNames,
  contextSwitcherClassName,
}: SidebarContentProps) => {
  const handleBugSelect = () => onItemSelect?.(BUG_REPORT_NAV_ITEM.key);

  return (
    <div
      className={`flex h-full w-full flex-col ${isCompact ? "p-2 items-center" : "p-6"}`}
    >
      <div
        className={`flex items-center gap-2 ${isCompact ? "justify-center" : "px-2"}`}
      >
        <Image
          alt="Flambeaux Progrès Logo"
          className={`rounded-full h-auto ${isCompact ? "w-10" : "w-[50px]"}`}
          height={68}
          src="/logo/logo-flambeau-progres.svg"
          width={50}
        />
        {!isCompact && (
          <span className="text-2xl font-extrabold text-[#E06511] leading-7">
            Flambeaux <span className="text-[#542C11]">Progrès</span>
          </span>
        )}
      </div>

      <Spacer y={8} />

      <ContextSwitcher
        compte={compte}
        espaces={espaces}
        etapesSuivies={etapesSuivies}
        isCompact={isCompact}
        triggerClassName={contextSwitcherClassName}
      />

      <ScrollShadow
        className={`-mr-6 h-full max-h-full py-6 pr-6 ${isCompact ? "w-full" : ""}`}
      >
        <Sidebar
          cleActive={cleActive}
          isCompact={isCompact}
          items={sidebarItems}
          navItemClassNames={navItemClassNames}
          onItemSelect={onItemSelect}
        />
      </ScrollShadow>

      <div
        className={cn(
          "shrink-0 pb-3",
          isCompact ? "flex w-full justify-center" : "px-0",
        )}
      >
        <BugReportNavLink isCompact={isCompact} onSelect={handleBugSelect} />
      </div>

      <footer
        className={`shrink-0 border-t border-dashboard-border pt-3 text-center text-tiny leading-tight text-default-400 ${
          isCompact ? "w-full px-1" : "px-2"
        }`}
      >
        {isCompact ? (
          <span>v{siteConfig.version}</span>
        ) : (
          <span>
            Développé par {siteConfig.author} - v{siteConfig.version}
          </span>
        )}
      </footer>
    </div>
  );
};
