import { useAuth } from "@/provider/auth-context";
import { Button } from "../ui/button";
import { CircleHelp, Megaphone, Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import { usePkTheme } from "../performance/theme";
import { NotificationBell } from "./notification-bell";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuItem,
} from "../ui/dropdown-menu";
import { Avatar, AvatarImage, AvatarFallback } from "../ui/avatar";
import { CartoonAvatar } from "../performance/avatars";
import { useMyAvatar } from "@/hooks/use-performance";
import { Link, useLocation } from "react-router";
import { cn } from "@/lib/utils";
import { useLayoutEffect, useRef, useState } from "react";

const SLIM_BLUE = "#072CB6"; // the same blue in light and dark mode
// The header strip: light grey in light mode, a very dark grey (not black) in dark mode. The page background behind it is set elsewhere.
const HEADER_BG = { light: "#F0F0F0", dark: "#1C1E22" };

// SLiM = Strategic, Leadership, improved, Measures — v1's tagline. Each
// initial (S, L, i, M) is enlarged and colored to echo the "SLiM" branding
// in the title above; the "i" is lowercase but sized to blend with the caps.
const SLiMTagline = () => {
  const initialClass = "font-bold";
  const initialStyle = { color: SLIM_BLUE, fontSize: "1.08em" };
  return (
    <>
      <span className={initialClass} style={initialStyle}>S</span>trategic{" · "}
      <span className={initialClass} style={initialStyle}>L</span>eadership{" · "}
      <span className={initialClass} style={initialStyle}>i</span>mproved{" · "}
      <span className={initialClass} style={initialStyle}>M</span>easures
    </>
  );
};

// Contextual section title shown in the top header — mirrors v1's per-section
// naming. Matched by path prefix; first match wins. Every title leads with
// "SLiM" and shares the same title/subheader typographic style.
const SECTION_TITLES: { prefix: string; title: string; subheader?: React.ReactNode }[] = [
  { prefix: "/workspaces", title: "SLiM Project Suite", subheader: <SLiMTagline /> },
  { prefix: "/dashboard", title: "SLiM Office Portal", subheader: <SLiMTagline /> },
  { prefix: "/onboarding", title: "SLiM Onboarding Tracker", subheader: <SLiMTagline /> },
  { prefix: "/strategy", title: "SLiM Strategic Planning", subheader: <SLiMTagline /> },
  { prefix: "/vetting", title: "SLiM Client Vetting", subheader: <SLiMTagline /> },
  { prefix: "/exco", title: "SLiM EXCO Management", subheader: <SLiMTagline /> },
  { prefix: "/performance", title: "SLiM Performance", subheader: <SLiMTagline /> },
  { prefix: "/divisions", title: "SLiM Performance", subheader: <SLiMTagline /> },
  { prefix: "/resources", title: "SLiM Internal Resources", subheader: <SLiMTagline /> },
  { prefix: "/services", title: "SLiM Products & Services", subheader: <SLiMTagline /> },
  { prefix: "/tools", title: "SLiM Helpful Tools", subheader: <SLiMTagline /> },
  { prefix: "/global", title: "SLiM Global Platform", subheader: <SLiMTagline /> },
  { prefix: "/members", title: "SLiM Portal Members", subheader: <SLiMTagline /> },
];

// The menu and header follow the switch everywhere. Pages that have a dark look so far (the Performance pages) follow it too;
// on any other page the content stays light, and the switch says so when it turns dark.
const THEMED = ["/performance", "/divisions", "/dashboard", "/onboarding", "/vetting", "/tools", "/members", "/exco", "/global", "/workspaces", "/user/profile"];
const ThemeSwitch = ({ pathname }: { pathname: string }) => {
  const { theme, toggle } = usePkTheme();
  const supported = THEMED.some((p) => pathname.startsWith(p));
  const next = theme === "dark" ? "light" : "dark";
  return (
    <Button
      variant="ghost" size="icon" title={`Switch to ${next} mode`} aria-label={`Switch to ${next} mode`}
      onClick={() => { toggle(); if (next === "dark" && !supported) toast.info("The menu and header are now dark. This page's content is still light: dark mode is being added page by page."); }}
    >
      {theme === "dark" ? <Sun /> : <Moon />}
    </Button>
  );
};

export const Header = () => {
  const location = useLocation();
  const { user, logout } = useAuth();
  const { theme } = usePkTheme();
  // The avatar they chose on the Profile (clients have none): shown when there is no uploaded photo.
  const { data: mine } = useMyAvatar(!!user && user.role !== "client");
  const myAvatar = user?.profilePicture ? null : mine?.avatar || null;

  const section = SECTION_TITLES.find((s) =>
    location.pathname.startsWith(s.prefix)
  );

  // Align the subheader to start under the "M" of "SLiM" — measure the width
  // of the leading "SLi" (first word minus its last char) in the title font.
  const leadRef = useRef<HTMLSpanElement>(null);
  const [subheaderOffset, setSubheaderOffset] = useState(0);
  const leadText = section ? section.title.split(" ")[0].slice(0, -1) : "";

  useLayoutEffect(() => {
    const measure = () => {
      if (leadRef.current) {
        setSubheaderOffset(leadRef.current.getBoundingClientRect().width);
      }
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [leadText]);

  return (
    <div className={cn("bg-background text-foreground sticky top-0 z-40 w-full", theme === "dark" && "dark")} style={{ backgroundColor: HEADER_BG[theme === "dark" ? "dark" : "light"] }}>
      <div className="flex h-16 sm:h-20 items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-center min-w-0">
          {section && (
            <h1
              className="text-sm sm:text-2xl font-bold leading-tight w-fit max-w-full truncate"
              style={{ color: SLIM_BLUE }}
            >
              {section.title}
            </h1>
          )}
          {/* hidden measurer: MUST match the title's font metrics (text-2xl) so
              the subheader offset lands under the "M" of SLiM */}
          <span
            ref={leadRef}
            aria-hidden="true"
            className="text-2xl font-bold absolute invisible pointer-events-none whitespace-pre"
          >
            {leadText}
          </span>
          {section?.subheader && (
            <p
              className={cn("hidden sm:block text-sm leading-tight", theme === "dark" ? "text-white" : "text-black")}
              style={{ marginLeft: subheaderOffset }}
            >
              {section.subheader}
            </p>
          )}
        </div>

        {/* Right-side actions */}
        <div className="flex shrink-0 items-center gap-0 sm:gap-2">
          {/* Bell — personal reminders / calendar events / chats (future) */}
          <NotificationBell />

          {/* Notices — important announcements posted by super admins (future) */}
          <Button variant="ghost" size="icon" title="Notices" className="hidden sm:inline-flex">
            <Megaphone />
          </Button>

          {/* Help — page/section-specific FAQ (future) */}
          <Button variant="ghost" size="icon" title="Help" className="hidden sm:inline-flex">
            <CircleHelp />
          </Button>

          {/* Dark / light mode: next to Help, just before the profile picture */}
          <ThemeSwitch pathname={location.pathname} />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring ml-1">
                <Avatar className="size-9 sm:size-12 border">
                  <AvatarImage src={user?.profilePicture} alt={user?.name} />
                  <AvatarFallback className="bg-primary text-lg text-primary-foreground">
                    {myAvatar ? <CartoonAvatar id={myAvatar} size="100%" round /> : user?.name?.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem>
                <Link to="/user/profile">Profile</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout}>Log Out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
};
