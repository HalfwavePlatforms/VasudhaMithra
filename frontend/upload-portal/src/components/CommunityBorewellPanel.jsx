import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Users,
  Plus,
  Copy,
  Check,
  Share2,
  Droplets,
  ShieldCheck,
  Clock,
  Activity,
  Link2,
  XCircle,
  CheckCircle2,
  RefreshCw,
  LogOut,
  Sprout,
} from "lucide-react";
import { ensureNeerNeetiToken } from "./JoinBorewellPage";

export default function CommunityBorewellPanel({
  user,
  section = "borewell_groups", // "borewell_groups" | "borewell_invites" | "borewell_activity"
  onNavigate,
}) {
  const [token, setToken] = useState(null);
  const [groups, setGroups] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState(() => localStorage.getItem("nn_selected_group_id") || "");
  const [detail, setDetail] = useState(null);
  const [myParcels, setMyParcels] = useState([]);
  const [readiness, setReadiness] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const [errMsg, setErrMsg] = useState(null);

  // Create Group modal
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [gName, setGName] = useState("");
  const [gDesc, setGDesc] = useState("");
  const [gLoc, setGLoc] = useState("");
  const [gSourceName, setGSourceName] = useState("Shared Borewell 01");
  const [gCapacity, setGCapacity] = useState("300");
  const [gStock, setGStock] = useState("108000");
  const [gParcelId, setGParcelId] = useState("");
  const [gShield, setGShield] = useState(true);
  const [gLifeline, setGLifeline] = useState("0");

  // Register Parcel modal
  const [showCreateParcel, setShowCreateParcel] = useState(false);
  const [pName, setPName] = useState("");
  const [pAcres, setPAcres] = useState("1.2");
  const [pCrop, setPCrop] = useState("ragi");
  const [pSoil, setPSoil] = useState("red_loam");

  // Invitation state
  const [invExpiryHours, setInvExpiryHours] = useState("72");
  const [invMaxUses, setInvMaxUses] = useState("25");
  const [latestInviteUrl, setLatestInviteUrl] = useState("");
  const [copied, setCopied] = useState(false);

  // Soil observation state
  const [soilChoice, setSoilChoice] = useState("crumbles");
  const [sabhaConcern, setSabhaConcern] = useState("");

  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);

  const authHeaders = useCallback(
    (tok) => ({
      "Content-Type": "application/json",
      Authorization: `Bearer ${tok || token}`,
    }),
    [token],
  );

  const loadGroupsAndParcels = useCallback(async (tok) => {
    const t = tok || (await ensureNeerNeetiToken(user));
    if (!t) return null;
    setToken(t);
    const headers = { Authorization: `Bearer ${t}` };
    const [gRes, pRes] = await Promise.all([
      fetch("/neerneeti-api/groups", { headers }),
      fetch("/neerneeti-api/groups/my-parcels", { headers }),
    ]);
    let nextGid = selectedGroupId;
    if (gRes.ok) {
      const gData = await gRes.json();
      const list = gData.groups || [];
      setGroups(list);
      if (list.length > 0 && (!nextGid || !list.some((x) => x.id === nextGid))) {
        nextGid = list[0].id;
        setSelectedGroupId(nextGid);
        localStorage.setItem("nn_selected_group_id", nextGid);
      } else if (list.length === 0) {
        nextGid = "";
        setSelectedGroupId("");
      }
    }
    if (pRes.ok) {
      const pData = await pRes.json();
      const plist = pData.parcels || [];
      setMyParcels(plist);
      if (plist.length > 0 && !gParcelId) {
        setGParcelId(plist[0].id);
      }
    }
    return { t, nextGid };
  }, [user, selectedGroupId, gParcelId]);

  const loadGroupDetail = useCallback(async (gid, tok) => {
    if (!gid || !tok) {
      setDetail(null);
      setReadiness(null);
      setLoading(false);
      return;
    }
    const headers = { Authorization: `Bearer ${tok}` };
    const [dRes, rRes] = await Promise.all([
      fetch(`/neerneeti-api/groups/${gid}`, { headers }),
      fetch(`/neerneeti-api/groups/${gid}/readiness`, { headers }),
    ]);
    if (dRes.ok) setDetail(await dRes.json());
    if (rRes.ok) setReadiness(await rRes.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const res = await loadGroupsAndParcels();
      if (!cancelled && res) {
        await loadGroupDetail(res.nextGid, res.t);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (selectedGroupId && token) {
      localStorage.setItem("nn_selected_group_id", selectedGroupId);
      loadGroupDetail(selectedGroupId, token);
    }
  }, [selectedGroupId, token, loadGroupDetail]);

  // Authenticated group-scoped WebSocket with automatic reconnection & resync
  useEffect(() => {
    if (!selectedGroupId || !token) {
      setWsConnected(false);
      return;
    }
    let closedByCleanup = false;
    const connectWs = () => {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${proto}//${window.location.host}/neerneeti-ws?group_id=${encodeURIComponent(selectedGroupId)}&token=${encodeURIComponent(token)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      ws.onopen = () => {
        setWsConnected(true);
        loadGroupDetail(selectedGroupId, token);
      };
      ws.onmessage = (ev) => {
        try {
          const evt = JSON.parse(ev.data);
          if (evt.event_type && evt.event_type !== "hello") {
            loadGroupDetail(selectedGroupId, token);
            loadGroupsAndParcels(token);
          }
        } catch {}
      };
      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByCleanup) {
          reconnectTimerRef.current = setTimeout(connectWs, 3000);
        }
      };
    };
    connectWs();
    return () => {
      closedByCleanup = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [selectedGroupId, token, loadGroupDetail, loadGroupsAndParcels]);

  const handleCreateParcel = async (e) => {
    e.preventDefault();
    setErrMsg(null);
    const res = await fetch("/neerneeti-api/groups/my-parcels", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        name: pName.trim(),
        area_acre: Number(pAcres) || 1.2,
        crop_key: pCrop,
        soil_key: pSoil,
        stage: "development",
      }),
    });
    if (res.ok) {
      const created = await res.json();
      setShowCreateParcel(false);
      setPName("");
      setGParcelId(created.id);
      setMsg(`Registered land parcel '${created.name}' (${created.area_acre} ac).`);
      await loadGroupsAndParcels(token);
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Could not register parcel.");
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    setErrMsg(null);
    const res = await fetch("/neerneeti-api/groups", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        name: gName.trim(),
        description: gDesc.trim(),
        location_label: gLoc.trim(),
        source_name: gSourceName.trim() || "Shared Borewell 01",
        capacity_lpm: Number(gCapacity) || 300,
        stock_L: Number(gStock) || 108000,
        parcel_id: gParcelId || null,
        tail_end_shield: gShield,
        lifeline_pct: Number(gLifeline) || 0,
      }),
    });
    if (res.ok) {
      const created = await res.json();
      setShowCreateGroup(false);
      setGName("");
      setGDesc("");
      setSelectedGroupId(created.group.id);
      setDetail(created);
      setMsg(`Created borewell group '${created.group.name}'.`);
      await loadGroupsAndParcels(token);
      await loadGroupDetail(created.group.id, token);
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Failed to create borewell group.");
    }
  };

  const handleGenerateInvite = async () => {
    if (!selectedGroupId) return;
    setErrMsg(null);
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/invitations`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        expires_hours: Number(invExpiryHours) || 72,
        max_uses: Number(invMaxUses) || 25,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const fullUrl = `${window.location.origin}/join-borewell/${data.invite_token}`;
      setLatestInviteUrl(fullUrl);
      setMsg("Private invitation link generated (token stored hashed on server).");
      await loadGroupDetail(selectedGroupId, token);
    }
  };

  const handleCopyInvite = () => {
    if (!latestInviteUrl) return;
    navigator.clipboard?.writeText(latestInviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRevokeInvite = async (invId) => {
    await fetch(`/neerneeti-api/groups/${selectedGroupId}/invitations/${invId}/revoke`, {
      method: "POST",
      headers: authHeaders(),
    });
    setMsg("Invitation link revoked.");
    await loadGroupDetail(selectedGroupId, token);
  };

  const handleApproveRequest = async (reqId) => {
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/requests/${reqId}/approve`, {
      method: "POST",
      headers: authHeaders(),
    });
    if (res.ok) {
      setDetail(await res.json());
      setMsg("Member approved and parcel associated with the borewell group.");
      await loadGroupDetail(selectedGroupId, token);
    }
  };

  const handleRejectRequest = async (reqId) => {
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/requests/${reqId}/reject`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ reason: "Declined by coordinator" }),
    });
    if (res.ok) {
      setDetail(await res.json());
      setMsg("Join request declined.");
    }
  };

  const handleStartSharing = async () => {
    setErrMsg(null);
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/sessions/start`, {
      method: "POST",
      headers: authHeaders(),
    });
    if (res.ok) {
      setDetail(await res.json());
      setMsg("Water-sharing session started and NeerNeeti allocation generated.");
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Could not start sharing session.");
    }
  };

  const handleGroupReplan = async (type) => {
    const body =
      type === "shortage"
        ? { type: "shortage", params: { pct: 30 } }
        : type === "power_cut"
        ? { type: "power_cut", params: { cut_start_min: 480, cut_end_min: 510 } }
        : { type: "normal", params: {} };
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/replan`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(body),
    });
    if (res.ok) {
      setDetail(await res.json());
      setMsg(`Group allocation replanned (${type}).`);
    }
  };

  const handleOpenSabha = async () => {
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/sabha/open`, {
      method: "POST",
      headers: authHeaders(),
    });
    if (res.ok) {
      setDetail(await res.json());
      setMsg("Sabha voting session opened for eligible members.");
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Failed to open Sabha.");
    }
  };

  const handleVoteSabha = async (vote) => {
    if (!detail?.sabha?.id) return;
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/sabha/${detail.sabha.id}/vote`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ vote, concern: sabhaConcern }),
    });
    if (res.ok) {
      setDetail(await res.json());
      setSabhaConcern("");
      setMsg(`Recorded your Sabha vote: ${vote}.`);
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Vote rejected.");
    }
  };

  const handleConfirmSabha = async () => {
    if (!detail?.sabha?.id) return;
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/sabha/${detail.sabha.id}/confirm`, {
      method: "POST",
      headers: authHeaders(),
    });
    if (res.ok) {
      setDetail(await res.json());
      setMsg("Sabha decision explicitly confirmed.");
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Quorum not reached yet.");
    }
  };

  const handleMySoilObservation = async () => {
    const myMember = detail?.members?.find((m) => m.farmer_id === detail?.my_farmer_id);
    if (!myMember?.parcel_id) return;
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/soil-observations`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ parcel_id: myMember.parcel_id, choice: soilChoice }),
    });
    if (res.ok) {
      setDetail(await res.json());
      setMsg("Soil observation submitted and broadcast to your borewell group.");
    }
  };

  const handleLeaveGroup = async () => {
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/leave`, {
      method: "POST",
      headers: authHeaders(),
    });
    if (res.ok) {
      setMsg("You left the borewell group. Historical receipts remain preserved.");
      await loadGroupsAndParcels(token);
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Cannot leave group.");
    }
  };

  const isCoordinator = detail?.my_role === "coordinator";
  const myTurn = detail?.latest_allocation?.plan?.plots?.find((p) => p.farmer_id === detail?.my_farmer_id);
  const myMember = detail?.members?.find((m) => m.farmer_id === detail?.my_farmer_id);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Group Header & Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-label-muted)]">
            NEERNEETI · COMMUNITY BOREWELL NETWORK
          </span>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[var(--color-text-primary)]">
            {detail ? detail.group.name : "My Borewell Groups"}
          </h1>
          <p className="text-xs text-[var(--color-text-muted)] mt-1">
            {detail
              ? `${detail.source.name} · Coordinator: ${detail.group.coordinator_name} · NeerNeeti recommends. The farmer group decides.`
              : "Create a shared borewell group, invite registered farmers, and coordinate irrigation turns live."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {groups.length > 0 && (
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="rounded-xl border border-[var(--color-border)] bg-white px-3 py-2 text-xs font-semibold"
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.member_count} members · {g.my_role})
                </option>
              ))}
            </select>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-semibold">
            <span className={`h-2 w-2 rounded-full ${wsConnected ? "bg-emerald-500" : "bg-amber-400"}`} />
            {wsConnected ? "Live Group Sync" : "REST Fallback"}
          </span>
          <button
            type="button"
            onClick={() => setShowCreateParcel(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-white px-3 py-2 text-xs font-semibold hover:bg-[var(--color-bg-tertiary)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Register Parcel
          </button>
          <button
            type="button"
            onClick={() => setShowCreateGroup(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-sidebar-bg)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--color-sidebar-hover)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Create Borewell Group
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {msg}
        </div>
      )}
      {errMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
          {errMsg}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-sm text-[var(--color-text-muted)]">Loading community borewell groups…</div>
      ) : !detail ? (
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-8 text-center space-y-4">
          <Droplets className="w-10 h-10 text-[#1E5631] mx-auto" />
          <h2 className="font-serif text-xl font-bold">No Borewell Groups Yet</h2>
          <p className="text-sm text-[var(--color-text-muted)] max-w-md mx-auto">
            Register your land parcel and create your first community borewell group to invite neighbouring farmers.
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowCreateParcel(true)}
              className="px-4 py-2 rounded-full border border-[#1E5631] text-[#1E5631] text-xs font-semibold cursor-pointer"
            >
              1. Register My Parcel ({myParcels.length})
            </button>
            <button
              type="button"
              onClick={() => setShowCreateGroup(true)}
              className="px-5 py-2 rounded-full bg-[#1E5631] text-white text-xs font-semibold cursor-pointer"
            >
              2. Create Borewell Group
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Group KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">Active Members</div>
              <div className="text-2xl font-serif font-bold">{detail.members.length}</div>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">Pending Requests</div>
              <div className="text-2xl font-serif font-bold text-[var(--color-accent)]">
                {detail.pending_requests.length}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">Sharing Session</div>
              <div className="text-sm font-bold mt-1 uppercase">
                {detail.current_session?.status || "Not Started"}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">Source Capacity</div>
              <div className="text-sm font-bold mt-1">
                {detail.source.is_capacity_known
                  ? `${detail.source.capacity_lpm} L/min · ${Math.round(detail.source.stock_L)} L`
                  : "Marked Unknown"}
              </div>
            </div>
          </div>

          {/* Pending Join Requests (Coordinator) */}
          {isCoordinator && detail.pending_requests.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-900">
                Pending Join Requests ({detail.pending_requests.length})
              </div>
              <div className="space-y-2">
                {detail.pending_requests.map((jr) => (
                  <div
                    key={jr.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-amber-200 p-3"
                  >
                    <div className="text-xs">
                      <strong className="text-sm text-[#16241F]">{jr.farmer_name}</strong> · Parcel:{" "}
                      <strong>{jr.parcel_name}</strong> ({jr.area_acre} ac, {jr.crop_en}) · Geometry:{" "}
                      {jr.has_geometry ? "Mapped" : "Unmapped"}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleApproveRequest(jr.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#1E5631] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectRequest(jr.id)}
                        className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Invitation Management */}
          {(section === "borewell_invites" || isCoordinator) && (
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-bold flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-[#1E5631]" /> Invitation Links
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Cryptographic tokens are hashed server-side; invited farmers receive member permissions only.
                  </p>
                </div>
                {isCoordinator && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={invExpiryHours}
                      onChange={(e) => setInvExpiryHours(e.target.value)}
                      className="rounded-lg border border-[var(--color-border)] bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="24">24h expiry</option>
                      <option value="72">72h expiry</option>
                      <option value="168">7d expiry</option>
                    </select>
                    <select
                      value={invMaxUses}
                      onChange={(e) => setInvMaxUses(e.target.value)}
                      className="rounded-lg border border-[var(--color-border)] bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="5">Max 5 uses</option>
                      <option value="25">Max 25 uses</option>
                      <option value="50">Max 50 uses</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleGenerateInvite}
                      className="px-4 py-1.5 rounded-lg bg-[#1E5631] text-white text-xs font-semibold cursor-pointer"
                    >
                      Generate Invite Link
                    </button>
                  </div>
                )}
              </div>

              {latestInviteUrl && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex flex-wrap items-center justify-between gap-2">
                  <code className="text-xs text-emerald-950 break-all">{latestInviteUrl}</code>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="px-3 py-1 rounded-lg bg-white border border-emerald-300 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? "Copied" : "Copy"}
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(`Join our Vasudha Mithra shared borewell group '${detail.group.name}': ${latestInviteUrl}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1 rounded-lg bg-[#25D366] text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Share2 className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  </div>
                </div>
              )}

              {detail.invitations?.length > 0 && (
                <div className="space-y-1.5 text-xs">
                  {detail.invitations.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between rounded-lg bg-white border border-[var(--color-border)] px-3 py-2"
                    >
                      <span>
                        ID: <code>{inv.id}</code> · Uses: {inv.uses_count}/{inv.max_uses} · Expires:{" "}
                        {new Date(inv.expires_at).toLocaleString()}
                      </span>
                      {inv.revoked_at ? (
                        <span className="text-red-600 font-semibold">Revoked</span>
                      ) : (
                        isCoordinator && (
                          <button
                            type="button"
                            onClick={() => handleRevokeInvite(inv.id)}
                            className="text-red-700 font-semibold hover:underline cursor-pointer"
                          >
                            Revoke
                          </button>
                        )
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Group Readiness & Start Water Sharing */}
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-bold">Sharing Session &amp; Live Allocation</h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Runs the NeerNeeti allocation engine across active group parcels. Never controls pump hardware.
                </p>
              </div>
              {isCoordinator && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!readiness?.ready}
                    onClick={handleStartSharing}
                    className="px-4 py-2 rounded-xl bg-[#1E5631] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Start Water Sharing
                  </button>
                  {detail.latest_allocation && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleGroupReplan("shortage")}
                        className="px-3 py-2 rounded-xl border border-[var(--color-border)] bg-white text-xs font-semibold cursor-pointer"
                      >
                        30% Shortage Replan
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGroupReplan("power_cut")}
                        className="px-3 py-2 rounded-xl border border-[var(--color-border)] bg-white text-xs font-semibold cursor-pointer"
                      >
                        Power Cut Replan
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {readiness && (
              <div className="flex flex-wrap gap-3 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-white border border-[var(--color-border)]">
                  Members: {readiness.has_active_members ? "Ready" : "Missing"}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white border border-[var(--color-border)]">
                  Parcels: {readiness.has_parcel_associations ? "Ready" : "Missing"}
                </span>
                {readiness.unmapped_parcels?.length > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900">
                    Unmapped parcels (no arbitrary distance assigned): {readiness.unmapped_parcels.join(", ")}
                  </span>
                )}
              </div>
            )}

            {/* Personal Turn Banner */}
            {myTurn && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs">
                <div className="font-bold text-emerald-900 uppercase">Your Irrigation Turn</div>
                <div className="mt-1 text-sm font-semibold text-[#16241F]">
                  Parcel {myTurn.parcel_name} · Allocated: {Math.round(myTurn.litres)} L (Recommended demand:{" "}
                  {Math.round(myTurn.demand_L)} L) · Priority Tier: {myTurn.tier}
                </div>
                <div className="text-[var(--color-text-muted)] mt-1">{myTurn.reason_en}</div>
              </div>
            )}

            {/* Group Allocation Table */}
            {detail.latest_allocation?.plan?.plots && (
              <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] uppercase">
                    <tr>
                      <th className="p-3">Farmer / Parcel</th>
                      <th className="p-3">Crop (Stage)</th>
                      <th className="p-3">Geometry / Dist</th>
                      <th className="p-3">NeedScore</th>
                      <th className="p-3">Allocated</th>
                      <th className="p-3">Why</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {detail.latest_allocation.plan.plots.map((p) => (
                      <tr key={p.id}>
                        <td className="p-3 font-semibold">
                          {p.farmer} · {p.parcel_name} ({p.area_acre} ac)
                        </td>
                        <td className="p-3">
                          {p.crop_en} ({p.stage})
                        </td>
                        <td className="p-3">
                          {p.has_geometry ? `${p.distance_m ?? "—"} m` : "Unmapped"}
                        </td>
                        <td className="p-3 font-bold">
                          {p.tier} ({Math.round(p.need * 100)})
                        </td>
                        <td className="p-3 font-bold text-[#1E5631]">{Math.round(p.litres)} L</td>
                        <td className="p-3 text-[var(--color-text-muted)] max-w-xs">{p.reason_en}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Sabha Mode + Soil Observation Row */}
          <div className="grid gap-6 md:grid-cols-2">
            {/* Group Sabha */}
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg font-bold">Group Sabha &amp; Voting</h3>
                {isCoordinator && detail.latest_allocation && (
                  <button
                    type="button"
                    onClick={handleOpenSabha}
                    className="px-3 py-1.5 rounded-lg bg-[#16241F] text-white text-xs font-semibold cursor-pointer"
                  >
                    Open New Sabha
                  </button>
                )}
              </div>
              {!detail.sabha ? (
                <p className="text-xs text-[var(--color-text-muted)]">
                  Start a sharing session, then open Sabha voting for group members.
                </p>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-white border border-[var(--color-border)] font-semibold">
                      Status: {detail.sabha.status}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-white border border-[var(--color-border)] font-semibold">
                      Quorum: {detail.sabha.agree_count} / {detail.sabha.quorum_required}
                    </span>
                  </div>
                  {detail.sabha.status === "open" && (
                    <div className="space-y-2">
                      <input
                        value={sabhaConcern}
                        onChange={(e) => setSabhaConcern(e.target.value)}
                        placeholder="Optional concern or note..."
                        className="w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleVoteSabha("agree")}
                          className="flex-1 py-2 rounded-lg bg-[#1E5631] text-white font-semibold cursor-pointer"
                        >
                          Vote Agree
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVoteSabha("concern")}
                          className="flex-1 py-2 rounded-lg border border-amber-400 bg-amber-50 text-amber-900 font-semibold cursor-pointer"
                        >
                          Raise Concern
                        </button>
                      </div>
                      {isCoordinator && detail.sabha.quorum_reached && (
                        <button
                          type="button"
                          onClick={handleConfirmSabha}
                          className="w-full py-2 rounded-lg bg-[#16241F] text-white font-semibold cursor-pointer"
                        >
                          Confirm Group Decision
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Soil Observation for Own Parcel */}
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-3">
              <h3 className="font-serif text-lg font-bold flex items-center gap-2">
                <Sprout className="w-4 h-4 text-[#1E5631]" /> Submit Soil Observation (Mrida)
              </h3>
              {myMember?.parcel_id ? (
                <>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Parcel: <strong>{myMember.parcel_name}</strong> · Current depletion: {myMember.dr_mm} mm
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {["crumbles", "loose_ball", "sticky"].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setSoilChoice(c)}
                        className={`rounded-lg py-2 text-xs font-semibold capitalize cursor-pointer ${
                          soilChoice === c
                            ? "bg-[#1E5631] text-white"
                            : "border border-[var(--color-border)] bg-white"
                        }`}
                      >
                        {c.replace("_", " ")}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleMySoilObservation}
                    className="w-full py-2 rounded-lg bg-[#16241F] text-white text-xs font-semibold cursor-pointer"
                  >
                    Update Soil Observation
                  </button>
                </>
              ) : (
                <p className="text-xs text-[var(--color-text-muted)]">No parcel associated with your membership.</p>
              )}
            </div>
          </div>

          {/* Members & Group Activity */}
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg font-bold flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#1E5631]" /> Group Members ({detail.members.length})
                </h3>
                {!isCoordinator && (
                  <button
                    type="button"
                    onClick={handleLeaveGroup}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Leave Group
                  </button>
                )}
              </div>
              <div className="space-y-2 text-xs">
                {detail.members.map((m) => (
                  <div
                    key={m.farmer_id}
                    className="flex items-center justify-between rounded-xl bg-white border border-[var(--color-border)] px-3 py-2"
                  >
                    <div>
                      <strong>{m.name}</strong>{" "}
                      <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-[#EAF4EE] text-[#1E5631] font-bold">
                        {m.role}
                      </span>
                      <div className="text-[var(--color-text-muted)]">
                        {m.parcel_name ? `${m.parcel_name} (${m.area_acre} ac)` : "No parcel"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-3">
              <h3 className="font-serif text-lg font-bold flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#1E5631]" /> Group Activity Log
              </h3>
              <div className="space-y-2 text-xs max-h-60 overflow-y-auto custom-scrollbar">
                {detail.events.map((e) => (
                  <div key={e.id} className="rounded-xl bg-white border border-[var(--color-border)] px-3 py-2">
                    <div className="font-semibold text-[#16241F]">{e.summary}</div>
                    <div className="text-[10px] text-[var(--color-text-muted)]">
                      {e.event_type} · {new Date(e.created_at).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Register Parcel Modal */}
      {showCreateParcel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleCreateParcel} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="font-serif text-lg font-bold">Register Your Land Parcel</h3>
            <input
              required
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              placeholder="Parcel name / Survey No. (e.g. Sy. 42/1)"
              className="w-full rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={pAcres}
                onChange={(e) => setPAcres(e.target.value)}
                placeholder="Area (acres)"
                className="rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm"
              />
              <select
                value={pCrop}
                onChange={(e) => setPCrop(e.target.value)}
                className="rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm"
              >
                <option value="ragi">Ragi</option>
                <option value="paddy">Paddy</option>
                <option value="maize">Maize</option>
                <option value="tomato">Tomato</option>
                <option value="areca">Areca</option>
              </select>
            </div>
            <select
              value={pSoil}
              onChange={(e) => setPSoil(e.target.value)}
              className="w-full rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm"
            >
              <option value="red_loam">Red Loam</option>
              <option value="black_clay">Black Clay</option>
              <option value="sandy_loam">Sandy Loam</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateParcel(false)}
                className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#1E5631] text-white text-xs font-semibold cursor-pointer"
              >
                Save Parcel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Borewell Group Modal */}
      {showCreateGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleCreateGroup} className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="font-serif text-lg font-bold">Create Borewell Sharing Group</h3>
            <input
              required
              value={gName}
              onChange={(e) => setGName(e.target.value)}
              placeholder="Group name (e.g. Green Valley Borewell Network)"
              className="w-full rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm"
            />
            <input
              value={gDesc}
              onChange={(e) => setGDesc(e.target.value)}
              placeholder="Short description (optional)"
              className="w-full rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={gLoc}
                onChange={(e) => setGLoc(e.target.value)}
                placeholder="Village / Taluk"
                className="rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm"
              />
              <input
                required
                value={gSourceName}
                onChange={(e) => setGSourceName(e.target.value)}
                placeholder="Shared borewell name"
                className="rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={gCapacity}
                onChange={(e) => setGCapacity(e.target.value)}
                placeholder="Pump rate (L/min)"
                className="rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={gStock}
                onChange={(e) => setGStock(e.target.value)}
                placeholder="Daily stock (L)"
                className="rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm"
              />
            </div>
            <label className="block text-xs font-semibold text-[var(--color-text-muted)]">
              Associate Your Parcel (optional)
            </label>
            <select
              value={gParcelId}
              onChange={(e) => setGParcelId(e.target.value)}
              className="w-full rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm"
            >
              <option value="">No parcel yet</option>
              {myParcels.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.area_acre} ac · {p.crop_en})
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={gShield} onChange={(e) => setGShield(e.target.checked)} />
              Enable Tail-End Shield
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateGroup(false)}
                className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#1E5631] text-white text-xs font-semibold cursor-pointer"
              >
                Create Group
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
