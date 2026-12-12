import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../features/client/auth.css";

export function ClientLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/");
  }

  return (
    <div className="app-shell">
      <header className="site-nav">
        <div className="site-nav__inner">
          <Link
            to="/"
            className="site-brand"
            aria-label="Acasă – Centrul de Gestionare Câini Fără Stăpân"
            title="Acasă – Centrul de Gestionare Câini Fără Stăpân"
          >
            <span className="site-brand__mark" aria-hidden="true">
              <img src="/images/logo-cgcfs.jpg" alt="" />
            </span>
            <span className="site-brand__text">
              <span>Centrul de Gestionare</span>
              <span>Câini Fără Stăpân</span>
            </span>
          </Link>

          <nav className="site-nav__links" aria-label="Navigare principală">
            <Link to="/caini" className="nav-link">
              Câini
            </Link>

            {user?.role === "admin" && (
              <Link to="/admin" className="nav-btn nav-btn--admin">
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
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="nav-link">
                  Login
                </Link>
                <Link to="/register" className="nav-btn nav-btn--primary">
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
    </div>
  );
}