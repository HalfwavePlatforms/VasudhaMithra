import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import Sidebar from "./components/Sidebar";
import TopBar from "./components/TopBar";
import CommandCentre from "./components/CommandCentre";
import DocumentIntake from "./components/DocumentIntake";
import VerificationDesk from "./components/VerificationDesk";
import LandRecords from "./components/LandRecords";
import GisParcels from "./components/GisParcels";
import AuditTrailView from "./components/AuditTrailView";
import AnalyticsView from "./components/AnalyticsView";
import LoginPage from "./components/LoginPage";
import PublicVerifyPage from "./components/PublicVerifyPage";
import CitizenVoiceQueryPage from "./components/CitizenVoiceQueryPage";
import ProfileCaptureModal from "./components/ProfileCaptureModal";
import NeerNeetiWorkspace from "./components/NeerNeetiWorkspace";
import LandingPage from "./components/LandingPage";
import JoinBorewellPage from "./components/JoinBorewellPage";
import CommunityBorewellPanel from "./components/CommunityBorewellPanel";
import AgriIntelligencePanel from "./components/AgriIntelligencePanel";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const APP_ROUTE_TO_TAB = {
  "/app": "command_centre",
  "/app/land": "land_records",
  "/app/soil": "soil_assist",
  "/app/crops": "water_management",
  "/app/water": "water_management",
  "/app/climate": "water_management",
  "/app/services": "citizen_voice",
};

function getInitialPath() {
  if (typeof window === "undefined") return "/";
  return window.location.pathname || "/";
}

export default function App() {
  const { t } = useTranslation();

  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("vasudha_auth");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [currentPath, setCurrentPath] = useState(getInitialPath);
  const [postLoginPath, setPostLoginPath] = useState(() => {
    const p = getInitialPath();
    return p.startsWith("/app") ? p : "/app";
  });

  const [showCaptureModal, setShowCaptureModal] = useState(false);
  const [pendingFaceCheck, setPendingFaceCheck] = useState(false);

  const [activeTab, setActiveTab] = useState(() => {
    const p = getInitialPath();
    if (APP_ROUTE_TO_TAB[p]) return APP_ROUTE_TO_TAB[p];
    try {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      if (tab && ["command_centre", "document_intake", "verification_desk", "land_records", "gis_parcels", "audit_trail", "analytics", "water_management", "water_map", "sabha_mode", "water_ledger", "soil_assist", "citizen_voice"].includes(tab)) {
        return tab;
      }
    } catch {}
    return "command_centre";
  });

  const navigateTo = (path) => {
    const target = path || "/";
    if (target.startsWith("/app") && !user) {
      setPostLoginPath(target);
      window.history.pushState({}, "", "/login");
      setCurrentPath("/login");
      return;
    }
    if (APP_ROUTE_TO_TAB[target]) {
      setActiveTab(APP_ROUTE_TO_TAB[target]);
    }
    if (window.location.pathname !== target) {
      window.history.pushState({}, "", target);
    }
    setCurrentPath(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname || "/";
      setCurrentPath(p);
      if (APP_ROUTE_TO_TAB[p]) {
        setActiveTab(APP_ROUTE_TO_TAB[p]);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  const [selectedRecordId, setSelectedRecordId] = useState(null);
  const [stats, setStats] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogin = (userSession) => {
    setUser(userSession);
    const savedRedirect = sessionStorage.getItem("vasudha_post_login_redirect");
    if (savedRedirect) {
      sessionStorage.removeItem("vasudha_post_login_redirect");
      window.history.pushState({}, "", savedRedirect);
      setCurrentPath(savedRedirect);
      setPendingFaceCheck(false);
      return;
    }
    const destination = postLoginPath && postLoginPath.startsWith("/app") ? postLoginPath : "/app";
    if (APP_ROUTE_TO_TAB[destination]) {
      setActiveTab(APP_ROUTE_TO_TAB[destination]);
    }
    window.history.pushState({}, "", destination);
    setCurrentPath(destination);
    // After person logs in, immediately take them to the face check page
    setPendingFaceCheck(true);
  };

  const handleLogout = () => {
    localStorage.removeItem("vasudha_auth");
    localStorage.removeItem("vasudha_token");
    setUser(null);
    setShowCaptureModal(false);
    setPendingFaceCheck(false);
    window.history.pushState({}, "", "/");
    setCurrentPath("/");
  };

  const handlePhotoCaptured = (pictureUrl) => {
    setUser((prev) => (prev ? { ...prev, picture: pictureUrl } : prev));
    setShowCaptureModal(false);
    setPendingFaceCheck(false);
  };

  const loadDashboardData = () => {
    if (!user) return;
    const token = localStorage.getItem("vasudha_token");
    const authHeaders = token
      ? { Authorization: `Bearer ${token}`, "X-Role": user?.xRole || "officer" }
      : { "X-Role": user?.xRole || "officer" };

    // 1. Fetch real stats
    fetch(`${API_BASE}/dashboard/stats`, { headers: authHeaders })
      .then((res) => {
        if (!res.ok) throw new Error(`Stats fetch failed: ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setStats(data);
      })
      .catch((e) => console.error("Error loading dashboard stats:", e))
      .finally(() => setLoading(false));

    // 2. Fetch real recent audit logs
    fetch(`${API_BASE}/dashboard/audit-trail?limit=15`, { headers: authHeaders })
      .then((res) => (res.ok ? res.json() : { audit_logs: [] }))
      .then((data) => setAuditLogs(data.audit_logs || []))
      .catch(() => {});
  };


  useEffect(() => {
    if (user) {
      loadDashboardData();
      const interval = setInterval(loadDashboardData, 8000);
      return () => clearInterval(interval);
    }
  }, [user]);

  // Refetch stats and audit trail on every navigation return so views are never stale
  useEffect(() => {
    if (user) {
      loadDashboardData();
    }
  }, [activeTab, user]);

  // Standalone Citizen Voice Query route (/ask or /voice)
  if (currentPath.startsWith("/ask") || currentPath.startsWith("/voice")) {
    return <CitizenVoiceQueryPage apiBase={API_BASE} />;
  }

  // Public read-only verification route for citizens, banks & buyers (no login required)
  if (currentPath.startsWith("/verify")) {
    return <PublicVerifyPage apiBase={API_BASE} />;
  }

  // Borewell invitation route (/join-borewell/<token>) — supports unauthenticated preview & authenticated join
  if (currentPath.startsWith("/join-borewell/")) {
    const inviteToken = currentPath.replace("/join-borewell/", "").split("/")[0].split("?")[0];
    return <JoinBorewellPage inviteToken={inviteToken} user={user} onNavigate={navigateTo} />;
  }

  // Public Vasudha Mithra landing page at /
  if (currentPath === "/" || currentPath === "") {
    return <LandingPage onNavigate={navigateTo} user={user} />;
  }

  if (!user) {
    return <LoginPage onLoginSuccess={handleLogin} apiBase={API_BASE} />;
  }

  // Mandatory Biometric Face Check page directly after login
  if (pendingFaceCheck) {
    return (
      <ProfileCaptureModal
        user={user}
        apiBase={API_BASE}
        isFullPage={true}
        onComplete={(pictureUrl) => {
          handlePhotoCaptured(pictureUrl);
          setPendingFaceCheck(false);
        }}
        onSkip={() => setPendingFaceCheck(false)}
      />
    );
  }

  const pageTitles = {
    command_centre: t("sidebar.commandCentre"),
    document_intake: t("sidebar.documentIntake"),
    verification_desk: t("sidebar.verificationDesk"),
    land_records: t("sidebar.landRecords"),
    gis_parcels: t("sidebar.gisParcels"),
    audit_trail: t("sidebar.auditTrail"),
    analytics: t("sidebar.analytics"),
    citizen_voice: t("sidebar.citizenVoice"),
  };

  return (
    <div className="flex min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] font-sans antialiased">
      {/* Sidebar (Fixed on Desktop, Off-canvas Drawer on Mobile) */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          setSidebarOpen(false);
        }}
        pendingCount={stats?.pending_review_count || 0}
        discrepancyCount={stats?.spatial_discrepancy_count || 0}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen w-full min-w-0">
        {/* Top Header Bar */}
        <TopBar
          title={pageTitles[activeTab] || t("sidebar.commandCentre")}
          breadcrumb={t("topbar.breadcrumbState")}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          pendingCount={stats?.pending_review_count || 0}
          user={user}
          onLogout={handleLogout}
          onUpdatePhoto={() => setShowCaptureModal(true)}
          auditLogs={auditLogs}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        />

        {/* Dynamic Page View */}
        <main className="flex-1 p-3 sm:p-6 lg:p-8 overflow-y-auto min-w-0">
          {activeTab === "command_centre" && (
            <CommandCentre
              stats={stats}
              auditLogs={auditLogs}
              loading={loading}
              setActiveTab={setActiveTab}
              user={user}
              onExport={() => {
                window.print();
              }}
            />
          )}

          {activeTab === "document_intake" && (
            <DocumentIntake
              apiBase={API_BASE}
              user={user}
              onUploadSuccess={(uploadData) => {
                loadDashboardData();
                if (uploadData?.record_id) {
                  setSelectedRecordId(uploadData.record_id);
                  setActiveTab("verification_desk");
                }
              }}
              setActiveTab={setActiveTab}
              setSelectedRecordId={setSelectedRecordId}
            />
          )}

          {activeTab === "verification_desk" && (
            <VerificationDesk
              apiBase={API_BASE}
              selectedRecordId={selectedRecordId}
              setSelectedRecordId={setSelectedRecordId}
              onRecordUpdated={loadDashboardData}
              setActiveTab={setActiveTab}
            />
          )}

          {activeTab === "land_records" && (
            <LandRecords
              apiBase={API_BASE}
              user={user}
              setActiveTab={setActiveTab}
              setSelectedRecordId={setSelectedRecordId}
            />
          )}

          {activeTab === "gis_parcels" && (
            <GisParcels
              apiBase={API_BASE}
              user={user}
              setActiveTab={setActiveTab}
              setSelectedRecordId={setSelectedRecordId}
            />
          )}

          {activeTab === "audit_trail" && (
            <AuditTrailView
              apiBase={API_BASE}
              user={user}
              setActiveTab={setActiveTab}
              setSelectedRecordId={setSelectedRecordId}
              selectedRecordId={selectedRecordId}
            />
          )}

          {activeTab === "analytics" && (
            <AnalyticsView apiBase={API_BASE} />
          )}

          {activeTab === "citizen_voice" && (
            <CitizenVoiceQueryPage apiBase={API_BASE} isEmbedded={true} />
          )}

          {["water_management", "water_map", "sabha_mode", "water_ledger", "soil_assist"].includes(
            activeTab
          ) && (
            <NeerNeetiWorkspace
              section={activeTab}
              apiBase={API_BASE}
              user={user}
              onOpenGroups={() => setActiveTab("borewell_groups")}
            />
          )}

          {["borewell_groups", "borewell_invites", "borewell_activity"].includes(activeTab) && (
            <CommunityBorewellPanel user={user} section={activeTab} onNavigate={navigateTo} />
          )}

          {["crops_fasal", "weather_ritu", "sahay_services"].includes(activeTab) && (
            <AgriIntelligencePanel
              user={user}
              section={activeTab}
              onOpenVoice={() => setActiveTab("citizen_voice")}
            />
          )}
        </main>
      </div>

      {/* Live OpenCV Profile Image Capture Modal */}
      {showCaptureModal && (
        <ProfileCaptureModal
          user={user}
          apiBase={API_BASE}
          onComplete={handlePhotoCaptured}
          onSkip={() => setShowCaptureModal(false)}
        />
      )}
    </div>
  );
}