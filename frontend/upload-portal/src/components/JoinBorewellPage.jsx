import React, { useCallback, useEffect, useState } from "react";
import {
  Droplets,
  Users,
  MapPin,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Plus,
  ShieldCheck,
} from "lucide-react";

export async function ensureNeerNeetiToken(user) {
  if (!user) return null;
  const cached = localStorage.getItem("neerneeti_token");
  const cachedEmail = localStorage.getItem("neerneeti_user_key");
  const userKey = (user.email || user.phone || user.actor || user.name || "farmer").toLowerCase();
  if (cached && cachedEmail === userKey) return cached;

  const res = await fetch("/neerneeti-api/groups/auth/bridge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: user.name || user.actor || (user.email ? user.email.split("@")[0] : "Farmer"),
      email: user.email || "",
      phone: user.phone || "",
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (data.token) {
    localStorage.setItem("neerneeti_token", data.token);
    localStorage.setItem("neerneeti_user_key", userKey);
    localStorage.setItem("neerneeti_farmer_id", data.farmer?.farmer_id || "");
  }
  return data.token || null;
}

export default function JoinBorewellPage({ inviteToken, user, onNavigate }) {
  const [preview, setPreview] = useState(null);
  const [parcels, setParcels] = useState([]);
  const [selectedParcelId, setSelectedParcelId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  // Quick parcel creation if farmer has none
  const [showCreateParcel, setShowCreateParcel] = useState(false);
  const [pName, setPName] = useState("");
  const [pAcres, setPAcres] = useState("1.2");
  const [pCrop, setPCrop] = useState("ragi");

  const loadPreviewAndParcels = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = user ? await ensureNeerNeetiToken(user) : null;
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const prevRes = await fetch(`/neerneeti-api/invitations/${encodeURIComponent(inviteToken)}`, { headers });
      const prevData = await prevRes.json();
      setPreview(prevData);

      if (user && token) {
        const pRes = await fetch("/neerneeti-api/groups/my-parcels", { headers });
        if (pRes.ok) {
          const pData = await pRes.json();
          const list = pData.parcels || [];
          setParcels(list);
          if (list.length > 0 && !selectedParcelId) {
            setSelectedParcelId(list[0].id);
          }
        }
      }
    } catch {
      setErrorMsg("Unable to load invitation details. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }, [inviteToken, user]);

  useEffect(() => {
    loadPreviewAndParcels();
  }, [loadPreviewAndParcels]);

  const handleSignInToJoin = () => {
    sessionStorage.setItem("vasudha_post_login_redirect", `/join-borewell/${inviteToken}`);
    onNavigate("/login");
  };

  const handleCreateParcel = async (e) => {
    e.preventDefault();
    if (!pName.trim()) return;
    const token = await ensureNeerNeetiToken(user);
    if (!token) return;
    const res = await fetch("/neerneeti-api/groups/my-parcels", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: pName.trim(),
        area_acre: Number(pAcres) || 1.2,
        crop_key: pCrop,
        soil_key: "red_loam",
        stage: "development",
      }),
    });
    if (res.ok) {
      setShowCreateParcel(false);
      setPName("");
      await loadPreviewAndParcels();
    }
  };

  const handleRequestJoin = async () => {
    if (!selectedParcelId) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const token = await ensureNeerNeetiToken(user);
      const res = await fetch(`/neerneeti-api/invitations/${encodeURIComponent(inviteToken)}/join`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ parcel_id: selectedParcelId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.detail || "Could not submit join request.");
      } else {
        setResultMsg(data.message || "Your request has been sent to the borewell group coordinator.");
        await loadPreviewAndParcels();
      }
    } catch {
      setErrorMsg("Network error submitting join request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-[#16241F] flex flex-col justify-center items-center p-4 sm:p-8 font-sans">
      <div className="w-full max-w-xl bg-white rounded-3xl border border-[#DCE8DF] shadow-sm overflow-hidden">
        {/* Top Brand Bar */}
        <div className="bg-[#16241F] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/logo-transparent.png" alt="Vasudha Mithra" className="w-7 h-7 bg-white rounded-lg p-0.5 object-contain" />
            <div>
              <div className="font-serif font-bold text-sm">VASUDHA MITHRA · NEERNEETI</div>
              <div className="text-[11px] text-emerald-200">Community Borewell Sharing Invitation</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(user ? "/app/water" : "/")}
            className="text-xs font-semibold text-emerald-200 hover:text-white cursor-pointer"
          >
            {user ? "Open Dashboard" : "Home"}
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {loading ? (
            <div className="py-12 text-center text-sm text-[#4A5D52]">Validating invitation link…</div>
          ) : !preview || preview.status !== "valid" ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-amber-700 mx-auto" />
              <h1 className="font-serif font-bold text-xl text-[#16241F]">
                {preview?.status === "expired" && "Expired Invitation"}
                {preview?.status === "revoked" && "Revoked Invitation"}
                {preview?.status === "full" && "Group Full"}
                {(!preview || preview.status === "invalid") && "Invalid Invitation"}
              </h1>
              <p className="text-sm text-[#4A5D52]">
                {preview?.status === "expired" && "This borewell-sharing invitation link has expired."}
                {preview?.status === "revoked" && "The group coordinator has revoked this invitation link."}
                {preview?.status === "full" && "This borewell group has reached its maximum member capacity."}
                {(!preview || preview.status === "invalid") && "This invitation link is invalid or does not exist."}
              </p>
              <button
                type="button"
                onClick={() => onNavigate("/")}
                className="px-5 py-2.5 rounded-full bg-[#16241F] text-white text-xs font-semibold cursor-pointer"
              >
                Return to Vasudha Mithra
              </button>
            </div>
          ) : (
            <>
              {/* Public Invitation Summary */}
              <div className="space-y-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF4EE] text-[#1E5631] text-xs font-semibold">
                  <Droplets className="w-3.5 h-3.5" /> Valid Borewell Network Invitation
                </div>
                <h1 className="font-serif font-bold text-2xl sm:text-3xl text-[#16241F]">
                  {preview.group_name}
                </h1>
                {preview.description && (
                  <p className="text-sm text-[#4A5D52]">{preview.description}</p>
                )}

                <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                  <div className="rounded-xl bg-[#FAFDFB] border border-[#E6ECE8] p-3">
                    <span className="text-[#6B7F73] block">Coordinator</span>
                    <strong className="text-sm text-[#16241F]">{preview.coordinator_name}</strong>
                  </div>
                  <div className="rounded-xl bg-[#FAFDFB] border border-[#E6ECE8] p-3">
                    <span className="text-[#6B7F73] block">Active Members</span>
                    <strong className="text-sm text-[#16241F] inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-[#1E5631]" /> {preview.member_count}
                    </strong>
                  </div>
                  {preview.location_label && (
                    <div className="rounded-xl bg-[#FAFDFB] border border-[#E6ECE8] p-3">
                      <span className="text-[#6B7F73] block">General Location</span>
                      <strong className="text-sm text-[#16241F] inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#1E5631]" /> {preview.location_label}
                      </strong>
                    </div>
                  )}
                  <div className="rounded-xl bg-[#FAFDFB] border border-[#E6ECE8] p-3">
                    <span className="text-[#6B7F73] block">Expires</span>
                    <strong className="text-sm text-[#16241F] inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#1E5631]" /> {new Date(preview.expires_at).toLocaleDateString()}
                    </strong>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F4F8F5] border border-[#DCE8DF] p-3 text-xs text-[#24392E] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#1E5631] shrink-0" />
                  <span>
                    Sharing rules: Tail-End Shield {preview.rules?.tail_end_shield ? "ON" : "OFF"} · Perennial Lifeline{" "}
                    {Math.round((preview.rules?.lifeline_pct || 0) * 100)}%
                  </span>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                  {errorMsg}
                </div>
              )}

              {resultMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{resultMsg}</span>
                </div>
              )}

              {/* Case A: Not logged in */}
              {!user ? (
                <div className="rounded-2xl border border-[#DCE8DF] bg-[#FAFDFB] p-5 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#16241F]">
                    Sign in to join this borewell-sharing group.
                  </p>
                  <button
                    type="button"
                    onClick={handleSignInToJoin}
                    className="w-full py-3 rounded-full bg-[#1E5631] hover:bg-[#164024] text-white text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    Sign In to Join <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : preview.membership_state === "already_member" ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-3">
                  <p className="text-sm font-semibold text-emerald-900">
                    You are already an active member of this borewell group.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate("/app/water")}
                    className="px-6 py-2.5 rounded-full bg-[#1E5631] text-white text-xs font-semibold cursor-pointer"
                  >
                    Open Borewell Group Dashboard →
                  </button>
                </div>
              ) : preview.membership_state === "already_pending" ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center space-y-2">
                  <p className="text-sm font-semibold text-amber-900">
                    Join Request Pending Coordinator Approval
                  </p>
                  <p className="text-xs text-amber-800">
                    Your request has been sent to the borewell group coordinator.
                  </p>
                </div>
              ) : parcels.length === 0 ? (
                /* Case B: Logged in, no registered parcel */
                <div className="rounded-2xl border border-[#DCE8DF] bg-[#FAFDFB] p-5 space-y-4">
                  <p className="text-sm font-semibold text-[#16241F]">
                    Register your agricultural land before joining this borewell-sharing group.
                  </p>
                  {!showCreateParcel ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCreateParcel(true)}
                        className="px-4 py-2.5 rounded-full bg-[#1E5631] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" /> Register Land Parcel Now
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate("/app/land")}
                        className="px-4 py-2.5 rounded-full border border-[#1E5631] text-[#1E5631] text-xs font-semibold cursor-pointer"
                      >
                        Go to Bhoomi (My Land)
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleCreateParcel} className="space-y-3 pt-2 border-t border-[#E6ECE8]">
                      <input
                        required
                        value={pName}
                        onChange={(e) => setPName(e.target.value)}
                        placeholder="Parcel name / Survey ref (e.g. Sy. 42/2)"
                        className="w-full rounded-xl border border-[#DCE8DF] px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          value={pAcres}
                          onChange={(e) => setPAcres(e.target.value)}
                          placeholder="Area (acres)"
                          className="rounded-xl border border-[#DCE8DF] px-3 py-2 text-xs"
                        />
                        <select
                          value={pCrop}
                          onChange={(e) => setPCrop(e.target.value)}
                          className="rounded-xl border border-[#DCE8DF] px-3 py-2 text-xs"
                        >
                          <option value="ragi">Ragi</option>
                          <option value="paddy">Paddy</option>
                          <option value="maize">Maize</option>
                          <option value="tomato">Tomato</option>
                          <option value="areca">Areca</option>
                        </select>
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-full bg-[#1E5631] text-white text-xs font-semibold cursor-pointer"
                      >
                        Save Parcel
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                /* Case C: Logged in with registered parcels */
                <div className="space-y-4">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#4A5D52]">
                    Select Your Land Parcel to Associate
                  </label>
                  <div className="space-y-2">
                    {parcels.map((p) => (
                      <label
                        key={p.id}
                        className={`flex items-center justify-between p-3.5 rounded-2xl border cursor-pointer transition-colors ${
                          selectedParcelId === p.id
                            ? "border-[#1E5631] bg-[#EDF5EF]"
                            : "border-[#E6ECE8] bg-white hover:bg-[#FAFDFB]"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="parcel"
                            checked={selectedParcelId === p.id}
                            onChange={() => setSelectedParcelId(p.id)}
                          />
                          <div>
                            <div className="text-sm font-semibold text-[#16241F]">{p.name}</div>
                            <div className="text-xs text-[#4A5D52]">
                              {p.area_acre} acres · {p.crop_en} · Geometry: {p.has_geometry ? "Mapped" : "Unmapped"}
                            </div>
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={submitting || !selectedParcelId}
                    onClick={handleRequestJoin}
                    className="w-full py-3 rounded-full bg-[#1E5631] hover:bg-[#164024] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? "Sending Request…" : "Request to Join Borewell Group"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
