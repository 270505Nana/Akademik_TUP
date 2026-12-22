/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { useLocation } from "react-router-dom";
import {
  getAcademicStaffData,
  getLecturerData,
  getStudentData,
} from "../service/api";

const AuthContext = createContext(null);
const INACTIVITY_ROLES = ["ADMIN", "DOSEN", "ADMIN_PRODI"];
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;
const PROFILE_THROTTLE_MS = 30 * 1000;

export const AuthProvider = ({ children }) => {
  const { pathname } = useLocation();

  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("simta_user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [profile, setProfile] = useState(() => {
    try {
      const stored = localStorage.getItem("simta_profile");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => {
    return localStorage.getItem("simta_token") || null;
  });

  const inactivityTimer = useRef(null);
  const isLoggingIn = useRef(false);
  const lastProfileFetchRef = useRef(0);
  const isFetchingProfileRef = useRef(false);
  const hasInitialMountRef = useRef(false);

  const login = async (userData) => {
    localStorage.removeItem("simta_user");
    localStorage.removeItem("simta_profile");
    localStorage.removeItem("simta_token");

    const { token: tkn, ...rest } = userData;

    isLoggingIn.current = true;

    setUser(rest);
    setProfile(null);
    setToken(tkn);
    localStorage.setItem("simta_user", JSON.stringify(rest));
    localStorage.setItem("simta_token", tkn);

    async function fetchProfile(role, id) {
      if (role === "MAHASISWA") {
        return getStudentData(id);
      }
      if (role === "DOSEN") {
        return getLecturerData(id);
      }
      if (role === "ADMIN") {
        return getAcademicStaffData(id);
      }
      return null;
    }

    try {
      const profileRes = await fetchProfile(rest?.role, rest?.id);
      if (profileRes) {
        const profileData = profileRes?.data || profileRes;
        if (profileData) {
          setProfile(profileData);
          localStorage.setItem("simta_profile", JSON.stringify(profileData));
          if (rest?.role === "DOSEN") lastProfileFetchRef.current = Date.now();
        }
      }
    } catch (err) {
      console.error("Gagal memuat profil saat login:", err);
    } finally {
      isLoggingIn.current = false;
    }
  };

  useEffect(() => {
    if (!user || !token) return;
    if (isLoggingIn.current) return;

    async function refreshProfile() {
      try {
        let profileRes = null;
        if (user.role === "MAHASISWA") {
          profileRes = await getStudentData(user.id);
        } else if (user.role === "DOSEN") {
          profileRes = await getLecturerData(user.id);
        } else if (user.role === "ADMIN") {
          profileRes = await getAcademicStaffData(user.id);
        }
        if (profileRes) {
          const profileData = profileRes?.data || profileRes;
          if (profileData) {
            setProfile(profileData);
            localStorage.setItem("simta_profile", JSON.stringify(profileData));
            if (user.role === "DOSEN") lastProfileFetchRef.current = Date.now();
          }
        }
      } catch (err) {
        console.error("Gagal refresh profil saat inisialisasi:", err);
      }
    }

    refreshProfile();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshDosenProfile = useCallback(async () => {
    if (!user || !token || user.role !== "DOSEN") return;
    if (isFetchingProfileRef.current) return;
    if (Date.now() - lastProfileFetchRef.current < PROFILE_THROTTLE_MS) return;

    isFetchingProfileRef.current = true;
    lastProfileFetchRef.current = Date.now();
    try {
      const profileRes = await getLecturerData(user.id);
      const profileData = profileRes?.data || profileRes;
      if (profileData) {
        setProfile(profileData);
        localStorage.setItem("simta_profile", JSON.stringify(profileData));
      }
    } catch (err) {
      console.error("Gagal refresh profil dosen:", err);
    } finally {
      isFetchingProfileRef.current = false;
    }
  }, [user, token]);

  useEffect(() => {
    const handleFocus = () => refreshDosenProfile();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") refreshDosenProfile();
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refreshDosenProfile]);

  useEffect(() => {
    if (!hasInitialMountRef.current) {
      hasInitialMountRef.current = true;
      return;
    }
    if (!pathname.startsWith("/dosen")) return;
    refreshDosenProfile();
  }, [pathname, refreshDosenProfile]);

  const logout = useCallback(() => {
    if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    setUser(null);
    setProfile(null);
    setToken(null);
    localStorage.removeItem("simta_user");
    localStorage.removeItem("simta_profile");
    localStorage.removeItem("simta_token");
    localStorage.removeItem("student_data");
  }, []);

  const logoutExpired = useCallback((message) => {
    if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    setUser(null);
    setProfile(null);
    setToken(null);
    localStorage.removeItem("simta_user");
    localStorage.removeItem("simta_profile");
    localStorage.removeItem("simta_token");
    localStorage.removeItem("student_data");
    window.location.href = `/login?expired=true&msg=${encodeURIComponent(message)}`;
  }, []);

  const resetInactivityTimer = useCallback(() => {
    if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    inactivityTimer.current = setTimeout(() => {
      logoutExpired("Maaf sesi anda sudah habis, silahkan login kembali");
    }, INACTIVITY_TIMEOUT_MS);
  }, [logoutExpired]);

  useEffect(() => {
    if (!user || !token) return;
    if (!INACTIVITY_ROLES.includes(user.role)) return;

    const events = [
      "mousedown",
      "mousemove",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];
    const handleActivity = () => resetInactivityTimer();

    resetInactivityTimer();

    events.forEach((e) =>
      window.addEventListener(e, handleActivity, { passive: true })
    );
    return () => {
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
      events.forEach((e) => window.removeEventListener(e, handleActivity));
    };
  }, [user, token, resetInactivityTimer]);

  useEffect(() => {
    const handleAuthExpired = () => {
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
      setUser(null);
      setProfile(null);
      setToken(null);
      localStorage.removeItem("simta_profile");
    };
    window.addEventListener("auth-expired", handleAuthExpired);
    return () => window.removeEventListener("auth-expired", handleAuthExpired);
  }, []);

  const isAuthenticated = !!user && !!token;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        token,
        login,
        logout,
        isAuthenticated,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam <AuthProvider>");
  return ctx;
};

export default AuthContext;