import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { fetchMyAdoptionRequests } from "../api/adoption.api";
import { useAuth } from "../context/AuthContext";
import { ChatbotWidget } from "../features/client/ChatbotWidget";
import "../features/client/auth.css";
import "../features/client/my-requests.css";

export function ClientLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [approvedCount, setApprovedCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;

    fetchMyAdoptionRequests()
      .then((list) => {
        if (!active) return;
        setApprovedCount(list.filter((r) => r.status === "approved").length);
      })
      .catch(() => {
        // Ignore silent badge errors
      });

    return () => {
      active = false;
    };
  }, [user, location.pathname]);

  function handleLogout() {
    setApprovedCount(0);
    setMenuOpen(false);
    logout();
    navigate("/");
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <div className="app-shell">
      <header className="site-nav">
        <div className="site-nav__inner">
          <div className="site-nav__bar">
            <Link
              to="/"
              onClick={closeMenu}
              className="site-brand"
              aria-label="Acasă – Centrul de Gestionare Câini Fără Stăpân"
              title="Acasă – Centrul de Gestionare Câini Fără Stăpân"
            >
              <span className="site-brand__mark" aria-hidden="true">
                <img src="/images/logo-cgcfs.png" alt="" />
              </span>
              <span className="site-brand__text">
                <span>Centrul de Gestionare</span>
                <span>Câini Fără Stăpân</span>
              </span>
            </Link>

            <button
              type="button"
              className="site-nav__burger"
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Închide meniul" : "Deschide meniul"}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? "✕" : "☰"}
            </button>
          </div>

          <nav
            className={`site-nav__links ${
              menuOpen ? "site-nav__links--open" : ""
            }`}
            aria-label="Navigare principală"
          >
            <Link to="/caini" className="nav-link" onClick={closeMenu}>
              Câini
            </Link>
            <Link to="/potrivire" className="nav-link" onClick={closeMenu}>
              Potrivire
            </Link>
            <Link to="/legislatie" className="nav-link" onClick={closeMenu}>
              Legislație
            </Link>

            {user && (
              <Link
                to="/cererile-mele"
                className="nav-link nav-link--with-badge"
                onClick={closeMenu}
              >
                <span>Cererile mele</span>
                {approvedCount > 0 && (
                  <span
                    className="nav-badge"
                    title="Cereri de adopție aprobate"
                  >
                    {approvedCount}
                  </span>
                )}
              </Link>
            )}

            {user?.role === "admin" && (
              <Link
                to="/admin"
                className="nav-btn nav-btn--admin"
                onClick={closeMenu}
              >
                Admin
              </Link>
            )}

            {user ? (
              <>
                <span className="nav-user">{user.full_name || user.email}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="nav-btn nav-btn--outline"
                >
                  Deconectare
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="nav-link" onClick={closeMenu}>
                  Login
                </Link>
                <Link
                  to="/register"
                  className="nav-btn nav-btn--primary"
                  onClick={closeMenu}
                >
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <ChatbotWidget />
    </div>
  );
}
