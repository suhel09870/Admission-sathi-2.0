import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import LineIcon from "../LineIcon";
import Logo from "../illustrations/Logo";
import Button from "./Button";
import LanguageToggle from "./LanguageToggle";
import { useLanguage } from "../../i18n/useLanguage";

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  const isActive = (path) => path === "/"
    ? isHome
    : pathname === path || pathname.startsWith(`${path}/`);

  const closeMenu = () => setMenuOpen(false);
  const navItems = [
    ["nav.home", "/"],
    ["nav.colleges", "/colleges"],
    ["nav.courses", "/courses"],
    ["nav.exams", "/exams"],
    ["nav.scholarships", "/scholarships"],
    ["nav.compare", "/compare"],
  ];

  return (
    <header className={`site-header site-header-global${isHome ? " home-header" : ""}`}>
      <Link to="/" className="site-brand" onClick={closeMenu} aria-label="Admission Saathi home">
        <span className="brand-mark"><Logo size={36} /></span>
        <span className="brand-text">
           <strong>Admission</strong>
           <span>Saathi</span>
         </span>
      </Link>

      <nav className="site-nav" aria-label="Main navigation">
        {navItems.map(([labelKey, path]) => (
          <Link key={path} to={path} aria-current={isActive(path) ? "page" : undefined}>
            {t(labelKey)}
          </Link>
        ))}
      </nav>

      <Link
        to="/colleges"
        className="header-search-link"
        aria-label="Search colleges"
      >
        <LineIcon name="search" size={19} />
      </Link>

      <div className="auth-links">
        <LanguageToggle />
        <Link to="/admin-login" className="login-link">{t("auth.adminLogin")}</Link>
        <Button to="/login" className="login-link" pill>
          <LineIcon name="user" size={16} /> {t("auth.login")}
        </Button>
        <Button to="/signup" className="signup-link" variant="outline" pill>
          {t("auth.signUp")} <LineIcon name="arrow" size={15} />
        </Button>
      </div>

      <button
        type="button"
        className={`mobile-menu-button ${menuOpen ? "active" : ""}`}
        onClick={() => setMenuOpen((previous) => !previous)}
        aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={menuOpen}
        aria-controls="global-mobile-menu"
      >
        <span></span><span></span><span></span>
      </button>

      <nav id="global-mobile-menu" className={`mobile-menu ${menuOpen ? "open" : ""}`} aria-label="Mobile navigation">
        {navItems.map(([labelKey, path]) => (
          <Link
            key={path}
            to={path}
            onClick={closeMenu}
            aria-current={isActive(path) ? "page" : undefined}
          >
            {t(labelKey)}
          </Link>
        ))}
        <div className="mobile-menu-divider"></div>
        <div style={{ padding: "6px 0" }}><LanguageToggle /></div>
        <Link to="/admin-login" className="mobile-login" onClick={closeMenu}>{t("auth.adminLogin")}</Link>
        <Link to="/login" className="mobile-login" onClick={closeMenu}>{t("auth.studentLogin")}</Link>
        <Link to="/signup" className="mobile-signup" onClick={closeMenu}>{t("auth.signUp")}</Link>
      </nav>
    </header>
  );
}