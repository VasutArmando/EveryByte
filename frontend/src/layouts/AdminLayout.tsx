import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../features/admin/admin.css";

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  function handleLogout() {
    setMenuOpen(false);
    logout();
    navigate("/");
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar__top">
          <div className="admin-sidebar__bar">
            <div>
              <span className="admin-brand__kicker">CGCFS Cluj-Napoca</span>
              <h2 className="admin-brand__title">Panou Admin</h2>
            </div>

            <button
              type="button"
              className="admin-mobile-toggle"
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Închide meniul admin" : "Deschide meniul admin"}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? "✕ Închide" : "☰ Meniu"}
            </button>
          </div>

          <div
            className={`admin-sidebar__collapsible ${
              menuOpen ? "admin-sidebar__collapsible--open" : ""
            }`}
          >
            <nav className="admin-nav" aria-label="Navigare admin">
              <NavLink
                to="/admin"
                end
                onClick={closeMenu}
                className={({ isActive }) =>
                  `admin-nav__link ${isActive ? "admin-nav__link--active" : ""}`
                }
              >
                Câini &amp; Media
              </NavLink>
              <NavLink
                to="/admin/cereri"
                onClick={closeMenu}
                className={({ isActive }) =>
                  `admin-nav__link ${isActive ? "admin-nav__link--active" : ""}`
                }
              >
                Cereri de adopție
              </NavLink>
              <NavLink
                to="/admin/evenimente"
                onClick={closeMenu}
                className={({ isActive }) =>
                  `admin-nav__link ${isActive ? "admin-nav__link--active" : ""}`
                }
              >
                Evenimente
              </NavLink>
              <NavLink
                to="/admin/povesti"
                onClick={closeMenu}
                className={({ isActive }) =>
                  `admin-nav__link ${isActive ? "admin-nav__link--active" : ""}`
                }
              >
                Povești de succes
              </NavLink>
              <NavLink
                to="/admin/ai"
                onClick={closeMenu}
                className={({ isActive }) =>
                  `admin-nav__link ${isActive ? "admin-nav__link--active" : ""}`
                }
              >
                Configurare AI
              </NavLink>
              <NavLink
                to="/admin/statistici"
                onClick={closeMenu}
                className={({ isActive }) =>
                  `admin-nav__link ${isActive ? "admin-nav__link--active" : ""}`
                }
              >
                Statistici
              </NavLink>
            </nav>

            <div className="admin-sidebar__footer">
              {user && (
                <span className="admin-user" title={user.email}>
                  {user.full_name || user.email}
                </span>
              )}
              <div className="admin-sidebar__actions">
                <Link
                  to="/"
                  onClick={closeMenu}
                  className="admin-sidebar__btn"
                >
                  Înapoi pe site
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="admin-sidebar__btn"
                >
                  Deconectare
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
