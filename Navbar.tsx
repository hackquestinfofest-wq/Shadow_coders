import { useState } from "react";
import type { AppView } from "../types/cyberresolve";

interface NavbarProps {
  currentView: AppView;
  userRole: "guest" | "citizen" | "team";
  userName: string | null;
  onNavigate: (view: AppView, sectionId?: string) => void;
  onOpenAuth: (defaultRole?: "citizen" | "team") => void;
  onSignOut: () => void;
}

export function Navbar({
  currentView,
  userRole,
  userName,
  onNavigate,
  onOpenAuth,
  onSignOut,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSectionClick = (sectionId: string) => {
    setMobileMenuOpen(false);
    onNavigate("landing", sectionId);
  };

  return (
    <header className="sticky top-4 z-40 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto bg-surface border border-border rounded-[16px] shadow-sm px-5 sm:px-6 py-3 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSectionClick("home")}
          className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-[6px] shrink-0 cursor-pointer"
        >
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect width="28" height="28" rx="7" fill="#141414" />
            <path
              d="M14 6L20 9V14.5C20 18.2 17.4 21.4 14 22.5C10.6 21.4 8 18.2 8 14.5V9L14 6Z"
              stroke="#FFFFFF"
              strokeWidth="1.6"
            />
            <circle cx="14" cy="14" r="2.2" fill="#3045FF" />
          </svg>
          <span className="text-[16px] font-semibold leading-[24px] text-on-surface whitespace-nowrap shrink-0">
            CyberResolve AI
          </span>
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-6">
          <button
            type="button"
            onClick={() => handleSectionClick("home")}
            className={`text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer hover:underline underline-offset-4 ${
              currentView === "landing"
                ? "text-on-surface"
                : "text-secondary-text hover:text-on-surface"
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick("platform")}
            className="text-[14px] font-medium text-secondary-text hover:text-on-surface hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Platform
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigate("awareness");
            }}
            className={`text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer hover:underline underline-offset-4 ${
              currentView === "awareness"
                ? "text-accent"
                : "text-secondary-text hover:text-on-surface"
            }`}
          >
            Cyber Awareness
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick("workflow")}
            className="text-[14px] font-medium text-secondary-text hover:text-on-surface hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick("security")}
            className="text-[14px] font-medium text-secondary-text hover:text-on-surface hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Security
          </button>
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          {userRole === "guest" ? (
            <button
              type="button"
              onClick={() => onOpenAuth("citizen")}
              className="inline-flex items-center justify-center px-4 py-2 rounded-[8px] bg-surface text-on-surface border border-border text-[14px] font-medium hover:bg-surface-subtle transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Sign In
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate(userRole === "team" ? "investigator" : "citizen")}
                className="inline-flex items-center justify-center px-4 py-2 rounded-[8px] bg-primary text-on-primary text-[14px] font-medium hover:opacity-90 transition-opacity duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {userRole === "team" ? "Investigator Desk" : userName || "Citizen Portal"}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="hidden sm:inline-flex items-center justify-center px-3 py-2 rounded-[8px] bg-surface text-secondary-text border border-border text-[13px] font-medium hover:bg-surface-subtle hover:text-on-surface transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-[8px] border border-border text-on-surface hover:bg-surface-subtle cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {mobileMenuOpen ? "close" : "menu"}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="lg:hidden max-w-6xl mx-auto mt-2 bg-surface border border-border rounded-[12px] shadow-sm p-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => handleSectionClick("home")}
            className="text-left px-3 py-2.5 rounded-[8px] text-[14px] font-medium text-on-surface hover:bg-surface-subtle"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick("platform")}
            className="text-left px-3 py-2.5 rounded-[8px] text-[14px] font-medium text-secondary-text hover:bg-surface-subtle hover:text-on-surface"
          >
            Platform
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigate("awareness");
            }}
            className="text-left px-3 py-2.5 rounded-[8px] text-[14px] font-medium text-secondary-text hover:bg-surface-subtle hover:text-on-surface"
          >
            Cyber Awareness
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick("workflow")}
            className="text-left px-3 py-2.5 rounded-[8px] text-[14px] font-medium text-secondary-text hover:bg-surface-subtle hover:text-on-surface"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick("security")}
            className="text-left px-3 py-2.5 rounded-[8px] text-[14px] font-medium text-secondary-text hover:bg-surface-subtle hover:text-on-surface"
          >
            Security
          </button>
          {userRole !== "guest" && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onSignOut();
              }}
              className="text-left px-3 py-2.5 rounded-[8px] text-[14px] font-medium text-error hover:bg-error-light"
            >
              Sign Out
            </button>
          )}
        </div>
      )}
    </header>
  );
}
