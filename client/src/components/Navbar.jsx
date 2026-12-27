import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "../context/AuthContext.jsx";
import { useGamification } from "../context/GamificationContext.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Badge } from "../components/ui/Badge.jsx";

const Navbar = () => {
  const { user, logout } = useAuth();
  const { gamification } = useGamification();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate("/login", { replace: true });
  };

  const hasRole = (role) => user?.role === role;

  const navLinkClass = ({ isActive }) =>
    `rounded-md px-3 py-1.5 text-xs font-medium transition ${
      isActive
        ? "bg-indigo-600 text-white"
        : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-3 sm:px-4">
        <Link
          to="/"
          onClick={() => setMenuOpen(false)}
          className="flex items-center gap-2 text-base font-semibold tracking-tight text-white"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white shadow-lg shadow-indigo-500/20">
            IA
          </span>
          <span className="hidden sm:inline">
            Interview<span className="text-indigo-400">AI</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-3 md:flex flex-wrap">
          {user ? (
            <>
              <NavLink to="/dashboard" className={navLinkClass}>
                Dashboard
              </NavLink>
              <NavLink to="/interviews/new" className={navLinkClass}>
                New Interview
              </NavLink>
              <NavLink to="/live-interview" className={navLinkClass}>
                Live Interview
              </NavLink>
              <NavLink to="/badges" className={navLinkClass}>
                Badges
              </NavLink>
              <NavLink to="/leaderboard" className={navLinkClass}>
                Leaderboard
              </NavLink>
              <NavLink to="/peer" className={navLinkClass}>
                Peer Mock
              </NavLink>
              <NavLink to="/roadmap" className={navLinkClass}>
                Roadmap
              </NavLink>
              <NavLink to="/review" className={navLinkClass}>
                Review
              </NavLink>
              <NavLink to="/settings" className={navLinkClass}>
                Settings
              </NavLink>
              {hasRole("admin") && (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin
                </NavLink>
              )}
              {hasRole("tpo") && (
                <NavLink to="/tpo" className={navLinkClass}>
                  TPO Dashboard
                </NavLink>
              )}
              {gamification && (
                <div className="flex items-center gap-2">
                  <Badge variant="primary" className="text-[10px]">
                    Lv {gamification.level}
                  </Badge>
                  <div className="w-20" title={`${gamification.xp} total XP`}>
                    <div className="mb-1 flex items-center justify-between text-[9px] leading-none text-slate-400">
                      <span>{gamification.xp} XP</span>
                      {gamification.levelInfo && (
                        <span>{gamification.levelInfo.progress}%</span>
                      )}
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
                        style={{ width: `${gamification.levelInfo?.progress ?? 0}%` }}
                      />
                    </div>
                  </div>
                  <Badge variant="warning" className="text-[10px]">
                    🔥 {gamification.currentStreak}
                  </Badge>
                </div>
              )}
              <Badge
                variant="default"
                className="text-[10px] hidden sm:inline"
                title={user.name}
              >
                {user.name}
              </Badge>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="text-xs font-medium transition text-slate-400 hover:text-slate-100"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="flex items-center justify-center rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm shadow-indigo-500/25 transition hover:bg-indigo-500"
              >
                Get Started
              </Link>
            </>
          )}
        </nav>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          className="inline-flex items-center justify-center rounded-lg border border-slate-800 p-2 text-slate-300 transition hover:bg-slate-900 md:hidden"
        >
          {menuOpen ? (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          ) : (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6h16" />
              <path d="M4 12h16" />
              <path d="M4 18h16" />
            </svg>
          )}
        </button>
      </div>

      {menuOpen && (
        <AnimatePresence>
          <motion.nav
            key="mobile-menu"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="border-t border-slate-800/80 bg-slate-950 px-4 py-4 md:hidden"
          >
            <div className="flex flex-col gap-3">
              {user ? (
                <>
                  <span className="text-xs font-medium text-slate-400">
                    Signed in as {user.name}
                  </span>
                  {hasRole("admin") && (
                    <NavLink
                      to="/admin"
                      onClick={() => setMenuOpen(false)}
                      className={navLinkClass}
                    >
                      Admin
                    </NavLink>
                  )}
                  {hasRole("tpo") && (
                    <NavLink
                      to="/tpo"
                      onClick={() => setMenuOpen(false)}
                      className={navLinkClass}
                    >
                      TPO Dashboard
                    </NavLink>
                  )}
                  <NavLink
                    to="/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    Dashboard
                  </NavLink>
                  <NavLink
                    to="/interviews/new"
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    New Interview
                  </NavLink>
                  <NavLink
                    to="/live-interview"
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    Live Interview
                  </NavLink>
                  <NavLink
                    to="/badges"
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    Badges
                  </NavLink>
                  <NavLink
                    to="/leaderboard"
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    Leaderboard
                  </NavLink>
                  <NavLink
                    to="/peer"
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    Peer Mock
                  </NavLink>
                  <NavLink
                    to="/roadmap"
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    Roadmap
                  </NavLink>
                  <NavLink
                    to="/review"
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    Review
                  </NavLink>
                  <NavLink
                    to="/settings"
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    Settings
                  </NavLink>
                  {gamification && (
                    <div className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2">
                      <Badge variant="primary" className="text-[10px]">
                        Lv {gamification.level}
                      </Badge>
                      <div className="flex-1">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                            style={{ width: `${gamification.levelInfo?.progress ?? 0}%` }}
                          />
                        </div>
                        <span className="mt-1 block text-[10px] text-slate-400">
                          {gamification.xp} XP
                        </span>
                      </div>
                      <Badge variant="warning" className="text-[10px]">
                        🔥 {gamification.currentStreak}
                      </Badge>
                    </div>
                  )}
                  <Button variant="outline" size="sm" onClick={handleLogout}>
                    Logout
                  </Button>
                </>
              ) : (
                <>
                  <NavLink
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className={navLinkClass}
                  >
                    Login
                  </NavLink>
                  <Link
                    to="/register"
                    className="flex items-center justify-center rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm shadow-indigo-500/25 transition hover:bg-indigo-500"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </motion.nav>
        </AnimatePresence>
      )}
    </header>
  );
};

export default Navbar;
