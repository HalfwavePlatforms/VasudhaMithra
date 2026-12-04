import React, { useCallback, useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Droplets,
  MapPin,
  Users,
  BookOpen,
  Sprout,
  Camera,
  CheckCircle2,
  AlertTriangle,
  Plus,
} from "lucide-react";
import { ensureNeerNeetiToken } from "./JoinBorewellPage";

const TIER_COLORS = {
  Critical: { bg: "#B8402A", fg: "#FFFFFF" },
  High: { bg: "#E8B33A", fg: "#16241F" },
  Medium: { bg: "#1D8374", fg: "#FFFFFF" },
  Low: { bg: "#7F9A8C", fg: "#FFFFFF" },
};

function fmtMin(m) {
  const hh = String(Math.floor(m / 60)).padStart(2, "0");
  const mm = String(Math.round(m % 60)).padStart(2, "0");
  return `${hh}:${mm}`;
}

export default function NeerNeetiWorkspace({
  section = "water_management",
  apiBase,
  user,
  onOpenGroups,
}) {
  const [token, setToken] = useState(null);
  const [groups, setGroups] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState(
    () => localStorage.getItem("nn_selected_group_id") || "",
  );
  const [detail, setDetail] = useState(null);
  const [soilData, setSoilData] = useState({ soil_profiles: [], observations: [] });
  const [wsConnected, setWsConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const [errMsg, setErrMsg] = useState(null);
  const [sliderMin, setSliderMin] = useState(400);

  // Jala-Naksha GeoJSON editor for farmer's own parcel
  const [geomParcelId, setGeomParcelId] = useState("");
  const [geomJsonInput, setGeomJsonInput] = useState("");

  // Sabha vote concern
  const [sabhaConcern, setSabhaConcern] = useState("");

  // FairShare delivery recording
  const [deliveryReceiptId, setDeliveryReceiptId] = useState("");
  const [deliveryType, setDeliveryType] = useState("reported");
  const [deliveryLitres, setDeliveryLitres] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");

  // Mrida Soil Profile & Observation
  const [soilChoice, setSoilChoice] = useState("crumbles");
  const [spType, setSpType] = useState("Red Loam");
  const [spTexture, setSpTexture] = useState("");
  const [spDate, setSpDate] = useState("");
  const [spPh, setSpPh] = useState("");
  const [spEc, setSpEc] = useState("");
  const [spOc, setSpOc] = useState("");
  const [spN, setSpN] = useState("");
  const [spP, setSpP] = useState("");
  const [spK, setSpK] = useState("");
  const [spNotes, setSpNotes] = useState("");
  const [photoStatus, setPhotoStatus] = useState(null);
  const [photoResult, setPhotoResult] = useState(null);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const overlayLayerRef = useRef(null);
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);

  const syncedOnceRef = useRef(false);

  const syncVerifiedVasudhaRecords = useCallback(
    async (tok, currentGid) => {
      try {
        const vToken = localStorage.getItem("vasudha_token");
        const vHeaders = vToken
          ? { Authorization: `Bearer ${vToken}`, "X-Role": user?.xRole || "admin" }
          : { "X-Role": user?.xRole || "admin" };
        const recRes = await fetch(`${apiBase}/records?limit=50`, { headers: vHeaders });
        if (!recRes.ok) return null;
        const recData = await recRes.json();
        const records = (Array.isArray(recData) ? recData : recData.records || []).filter((r) =>
          ["validated", "verified", "approved"].includes(String(r.status || "").toLowerCase()),
        );
        if (records.length === 0) return null;

        const payload = {
          group_id: currentGid || null,
          records: records.map((r) => ({
            record_id: r.record_id || r.id,
            status: r.status,
            owner_name: r.fields?.owner_name || "",
            survey_number: r.fields?.survey_number || "",
            area_acres:
              parseFloat(String(r.gis?.area_gis_acres || r.gis?.area_doc_acres || r.fields?.plot_area || "1.0")) || 1.0,
            geometry: r.gis?.geometry || null,
          })),
        };
        const syncRes = await fetch("/neerneeti-api/groups/sync-vasudha-records", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
          body: JSON.stringify(payload),
        });
        return syncRes.ok ? await syncRes.json() : null;
      } catch {
        return null;
      }
    },
    [apiBase, user],
  );

  const loadWorkspace = useCallback(
    async (explicitGid) => {
      setErrMsg(null);
      try {
        let tok = await ensureNeerNeetiToken(user);
        if (!tok) {
          setLoading(false);
          return;
        }
        let headers = { Authorization: `Bearer ${tok}` };

        let gRes = await fetch("/neerneeti-api/groups", { headers });
        if (gRes.status === 401) {
          localStorage.removeItem("neerneeti_token");
          tok = await ensureNeerNeetiToken(user);
          if (!tok) {
            setLoading(false);
            return;
          }
          headers = { Authorization: `Bearer ${tok}` };
          gRes = await fetch("/neerneeti-api/groups", { headers });
        }
        setToken(tok);

        let gid = explicitGid || selectedGroupId;
        if (!syncedOnceRef.current) {
          syncedOnceRef.current = true;
          const synced = await syncVerifiedVasudhaRecords(tok, gid);
          if (synced?.group_id && !gid) {
            gid = synced.group_id;
            setSelectedGroupId(gid);
            localStorage.setItem("nn_selected_group_id", gid);
          }
          gRes = await fetch("/neerneeti-api/groups", { headers });
        }
        if (gRes.ok) {
          const gData = await gRes.json();
          const list = gData.groups || [];
          setGroups(list);
          if (list.length === 0) {
            setSelectedGroupId("");
            setDetail(null);
            setLoading(false);
            return;
          }
          if (!gid || !list.some((g) => g.id === gid)) {
            gid = list[0].id;
            setSelectedGroupId(gid);
            localStorage.setItem("nn_selected_group_id", gid);
          }
        }
        if (gid) {
          const [dRes, sRes] = await Promise.all([
            fetch(`/neerneeti-api/groups/${gid}`, { headers }),
            fetch(`/neerneeti-api/groups/${gid}/soil-profiles`, { headers }),
          ]);
          if (dRes.ok) {
            const dJson = await dRes.json();
            setDetail(dJson);
            const myMem = dJson.members?.find((m) => m.farmer_id === dJson.my_farmer_id);
            if (myMem?.parcel_id && !geomParcelId) setGeomParcelId(myMem.parcel_id);
            if (dJson.receipts?.length > 0 && !deliveryReceiptId) {
              setDeliveryReceiptId(dJson.receipts[0].id);
            }
          }
          if (sRes.ok) setSoilData(await sRes.json());
        }
      } catch {
        setErrMsg("Unable to reach NeerNeeti backend. Please verify connection.");
      } finally {
        setLoading(false);
      }
    },
    [user, selectedGroupId, geomParcelId, deliveryReceiptId],
  );

  useEffect(() => {
    loadWorkspace();
  }, [user]);

  useEffect(() => {
    if (selectedGroupId && token) {
      localStorage.setItem("nn_selected_group_id", selectedGroupId);
      loadWorkspace(selectedGroupId);
    }
  }, [selectedGroupId]);

  // Authenticated group-scoped WebSocket with reconnect & resync
  useEffect(() => {
    if (!selectedGroupId || !token) {
      setWsConnected(false);
      return;
    }
    let closedByCleanup = false;
    const connectWs = () => {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(
        `${proto}//${window.location.host}/neerneeti-ws?group_id=${encodeURIComponent(
          selectedGroupId,
        )}&token=${encodeURIComponent(token)}`,
      );
      wsRef.current = ws;
      ws.onopen = () => {
        setWsConnected(true);
        loadWorkspace(selectedGroupId);
      };
      ws.onmessage = (ev) => {
        try {
          const evt = JSON.parse(ev.data);
          if (evt.event_type && evt.event_type !== "hello") {
            loadWorkspace(selectedGroupId);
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
  }, [selectedGroupId, token]);

  // Soil photo status for farmer's own parcel
  const myMember = detail?.members?.find((m) => m.farmer_id === detail?.my_farmer_id);
  useEffect(() => {
    if (section !== "soil_assist" || !myMember?.parcel_id) return;
    fetch(`/neerneeti-api/soil-photo/plots/${myMember.parcel_id}/status`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setPhotoStatus)
      .catch(() => {});
  }, [section, myMember?.parcel_id]);

  // Jala-Naksha Leaflet Map — real geometry only, initialized once
  useEffect(() => {
    if (section !== "water_map" || !detail || !mapContainerRef.current) return;
    const mappedMembers = (detail.members || []).filter((m) => m.has_geometry && m.geometry?.coordinates?.[0]);
    const hasSource = detail.source?.lat != null && detail.source?.lng != null;
    if (!hasSource && mappedMembers.length === 0) return;

    const center = hasSource
      ? [detail.source.lat, detail.source.lng]
      : [mappedMembers[0].centroid.lat, mappedMembers[0].centroid.lng];

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, { center, zoom: 15 });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);
      overlayLayerRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
    }
  }, [section, detail]);

  useEffect(() => {
    if (section === "water_map") return;
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
      overlayLayerRef.current = null;
    }
  }, [section]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        overlayLayerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (section !== "water_map" || !detail || !overlayLayerRef.current) return;
    const layer = overlayLayerRef.current;
    layer.clearLayers();

    const hasSource = detail.source?.lat != null && detail.source?.lng != null;
    if (hasSource) {
      const bwIcon = L.divIcon({
        html: `<div style="background:#1D8374;color:#fff;border:2px solid #fff;border-radius:999px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;font-weight:bold;box-shadow:0 2px 6px rgba(0,0,0,0.3)">💧</div>`,
        className: "",
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker([detail.source.lat, detail.source.lng], { icon: bwIcon })
        .bindTooltip(`Shared Source: ${detail.source.name}`)
        .addTo(layer);
    }

    const planById = new Map(
      (detail.latest_allocation?.plan?.plots || []).map((p) => [p.id, p]),
    );
    const boundsPts = [];
    if (hasSource) boundsPts.push([detail.source.lat, detail.source.lng]);

    (detail.members || []).forEach((m) => {
      if (!m.has_geometry || !m.geometry?.coordinates?.[0]) return;
      const pp = planById.get(m.parcel_id);
      const col = TIER_COLORS[pp?.tier || "Medium"]?.bg || "#1D8374";
      const isReceiving = pp?.slots?.some(([s, e]) => sliderMin >= s && sliderMin <= e);
      const latlngs = m.geometry.coordinates[0].map(([lng, lat]) => [lat, lng]);
      latlngs.forEach((pt) => boundsPts.push(pt));

      L.polygon(latlngs, {
        color: isReceiving ? "#D9714B" : "#16241F",
        weight: isReceiving ? 4 : 2,
        fillColor: col,
        fillOpacity: isReceiving ? 0.65 : 0.4,
      })
        .bindTooltip(
          `${m.name} · ${m.parcel_name} (${m.area_acre} ac${
            m.distance_m != null ? `, ${m.distance_m} m` : ""
          })`,
        )
        .addTo(layer);

      if (hasSource && m.centroid) {
        L.polyline(
          [
            [detail.source.lat, detail.source.lng],
            [m.centroid.lat, m.centroid.lng],
          ],
          {
            color: isReceiving ? "#D9714B" : "#1D8374",
            weight: isReceiving ? 4 : 2,
            dashArray: "6 6",
          },
        ).addTo(layer);
      }
    });

    if (boundsPts.length > 0 && mapInstanceRef.current) {
      mapInstanceRef.current.fitBounds(boundsPts, { padding: [24, 24], maxZoom: 17 });
    }
  }, [section, detail, sliderMin]);

  const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  });

  const handleStartSharing = async () => {
    setErrMsg(null);
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/sessions/start`, {
      method: "POST",
      headers: authHeaders(),
    });
    if (res.ok) {
      setDetail(await res.json());
      setMsg("Allocation generated from active group parcels.");
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Could not start allocation session.");
    }
  };

  const handleReplan = async (type) => {
    setErrMsg(null);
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
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Replanning failed.");
    }
  };

  const handleSaveGeometry = async (e) => {
    e.preventDefault();
    setErrMsg(null);
    if (!geomParcelId) return;
    try {
      const parsed = JSON.parse(geomJsonInput);
      const res = await fetch(`/neerneeti-api/groups/my-parcels/${geomParcelId}/geometry`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ geometry: parsed }),
      });
      if (res.ok) {
        setMsg("Parcel geometry saved and broadcast to group.");
        setGeomJsonInput("");
        await loadWorkspace(selectedGroupId);
      } else {
        const err = await res.json().catch(() => ({}));
        setErrMsg(err.detail || "Invalid GeoJSON Polygon.");
      }
    } catch {
      setErrMsg("Please enter valid GeoJSON Polygon JSON.");
    }
  };

  const handleOpenSabha = async () => {
    setErrMsg(null);
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/sabha/open`, {
      method: "POST",
      headers: authHeaders(),
    });
    if (res.ok) {
      setDetail(await res.json());
      setMsg("Sabha voting session opened.");
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Could not open Sabha.");
    }
  };

  const handleVote = async (vote) => {
    if (!detail?.sabha?.id) return;
    setErrMsg(null);
    const res = await fetch(
      `/neerneeti-api/groups/${selectedGroupId}/sabha/${detail.sabha.id}/vote`,
      {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ vote, concern: sabhaConcern }),
      },
    );
    if (res.ok) {
      setDetail(await res.json());
      setSabhaConcern("");
      setMsg(`Vote recorded (${vote}).`);
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Vote failed.");
    }
  };

  const handleConfirmSabha = async () => {
    if (!detail?.sabha?.id) return;
    setErrMsg(null);
    const res = await fetch(
      `/neerneeti-api/groups/${selectedGroupId}/sabha/${detail.sabha.id}/confirm`,
      { method: "POST", headers: authHeaders() },
    );
    if (res.ok) {
      setDetail(await res.json());
      setMsg("Sabha decision explicitly confirmed.");
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Quorum not met yet.");
    }
  };

  const handleRecordDelivery = async (e) => {
    e.preventDefault();
    if (!deliveryReceiptId || deliveryLitres === "") return;
    setErrMsg(null);
    const res = await fetch(
      `/neerneeti-api/groups/${selectedGroupId}/receipts/${deliveryReceiptId}/delivery`,
      {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          delivery_type: deliveryType,
          litres: Number(deliveryLitres),
          note: deliveryNote,
        }),
      },
    );
    if (res.ok) {
      setDetail(await res.json());
      setDeliveryLitres("");
      setDeliveryNote("");
      setMsg(`Recorded ${deliveryType} delivery.`);
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Could not record delivery.");
    }
  };

  const handleSaveSoilObservation = async () => {
    if (!myMember?.parcel_id) return;
    setErrMsg(null);
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/soil-observations`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ parcel_id: myMember.parcel_id, choice: soilChoice }),
    });
    if (res.ok) {
      setDetail(await res.json());
      setMsg("Field soil observation saved.");
      await loadWorkspace(selectedGroupId);
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Failed to save soil observation.");
    }
  };

  const handleSaveSoilProfile = async (e) => {
    e.preventDefault();
    if (!myMember?.parcel_id) return;
    setErrMsg(null);
    const numOrNull = (v) => (v === "" ? null : Number(v));
    const res = await fetch(`/neerneeti-api/groups/${selectedGroupId}/soil-profiles`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        parcel_id: myMember.parcel_id,
        soil_type: spType,
        soil_texture: spTexture,
        test_date: spDate,
        ph: numOrNull(spPh),
        ec: numOrNull(spEc),
        organic_carbon: numOrNull(spOc),
        nitrogen: numOrNull(spN),
        phosphorus: numOrNull(spP),
        potassium: numOrNull(spK),
        notes: spNotes,
      }),
    });
    if (res.ok) {
      setMsg("Soil test profile saved.");
      setSpNotes("");
      await loadWorkspace(selectedGroupId);
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Could not save soil profile.");
    }
  };

  const handleSoilPhotoCalibrate = async (kind, file) => {
    if (!file || !myMember?.parcel_id) return;
    const fd = new FormData();
    fd.append("plot_id", myMember.parcel_id);
    fd.append("kind", kind);
    fd.append("image", file);
    const res = await fetch("/neerneeti-api/soil-photo/calibrate", { method: "POST", body: fd });
    if (res.ok) {
      setMsg(`Calibrated ${kind} reference photo for your parcel.`);
      const st = await fetch(`/neerneeti-api/soil-photo/plots/${myMember.parcel_id}/status`).then((r) =>
        r.json(),
      );
      setPhotoStatus(st);
    }
  };

  const handleSoilPhotoAnalyze = async (file) => {
    if (!file || !myMember?.parcel_id) return;
    const fd = new FormData();
    fd.append("plot_id", myMember.parcel_id);
    fd.append("image", file);
    const res = await fetch("/neerneeti-api/soil-photo/analyze", { method: "POST", body: fd });
    if (res.ok) setPhotoResult(await res.json());
  };

  const handleSeedDemo = async () => {
    setErrMsg(null);
    let tok = token || (await ensureNeerNeetiToken(user));
    if (!tok) return;
    let res = await fetch("/neerneeti-api/groups/seed-demo", {
      method: "POST",
      headers: { Authorization: `Bearer ${tok}` },
    });
    if (res.status === 401) {
      localStorage.removeItem("neerneeti_token");
      tok = await ensureNeerNeetiToken(user);
      if (tok) {
        setToken(tok);
        res = await fetch("/neerneeti-api/groups/seed-demo", {
          method: "POST",
          headers: { Authorization: `Bearer ${tok}` },
        });
      }
    }
    if (res.ok) {
      const det = await res.json();
      setSelectedGroupId(det.group.id);
      localStorage.setItem("nn_selected_group_id", det.group.id);
      setDetail(det);
      setMsg("Loaded synthetic Demo Borewell Group with 3 mapped parcels, water allocation, Sabha, and soil data.");
      await loadWorkspace(det.group.id);
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Could not load demo borewell group.");
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-[var(--color-text-muted)]">Loading real group records…</div>;
  }

  const isCoordinator = detail?.my_role === "coordinator";
  const plan = detail?.latest_allocation?.plan || null;
  const unmappedMembers = (detail?.members || []).filter((m) => !m.has_geometry);
  const mappedMembers = (detail?.members || []).filter((m) => m.has_geometry);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-label-muted)]">
            VASUDHA MITHRA · {section === "soil_assist" ? "MRIDA SOIL INTELLIGENCE" : "NEERNEETI WATER INTELLIGENCE"}
          </span>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[var(--color-text-primary)]">
            {section === "water_management" && "NeerNeeti — Fair and Intelligent Water Management"}
            {section === "water_map" && "Jala-Naksha GIS Water Map"}
            {section === "sabha_mode" && "Sabha Mode — Group Decision & Voting"}
            {section === "water_ledger" && "FairShare Ledger & Allocation Receipts"}
            {section === "soil_assist" && "Mrida — Understand Your Soil"}
          </h1>
          <p className="text-xs text-[var(--color-text-muted)] mt-1">
            {section === "soil_assist"
              ? "Every record below comes from farmer-entered soil observations or lab test entries."
              : "NeerNeeti recommends. The farmer group decides. It does not control pumps."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {groups.length > 0 && (
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="rounded-xl border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-semibold"
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.member_count} members)
                </option>
              ))}
            </select>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3 py-1 text-xs font-semibold">
            <span className={`h-2 w-2 rounded-full ${wsConnected ? "bg-emerald-500" : "bg-amber-400"}`} />
            {wsConnected ? "Live Group Sync" : "REST Fallback"}
          </span>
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

      {/* Honest Empty State when user has no borewell groups */}
      {!detail ? (
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-8 text-center space-y-4">
          <Droplets className="w-10 h-10 text-[#1E5631] mx-auto" />
          <h2 className="font-serif text-xl font-bold">No Borewell Groups Yet</h2>
          <p className="text-sm text-[var(--color-text-muted)] max-w-lg mx-auto">
            Create a borewell-sharing group or join an existing one using an invitation link. Real farmer parcels,
            allocations, maps, Sabha votes, and soil records will appear here once connected.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {onOpenGroups && (
              <button
                type="button"
                onClick={onOpenGroups}
                className="px-5 py-2.5 rounded-full bg-[#1E5631] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Go to My Borewell Groups
              </button>
            )}
            <button
              type="button"
              onClick={handleSeedDemo}
              className="px-5 py-2.5 rounded-full border border-[#1E5631] text-[#1E5631] bg-white hover:bg-[#EDF5EF] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              Load Demo Borewell Group (Maps, Water, Sabha, Soil)
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* SECTION 1: WATER MANAGEMENT */}
          {section === "water_management" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
                <div className="text-xs">
                  <strong>{detail.group.name}</strong> · Source: <strong>{detail.source.name}</strong> ·{" "}
                  {detail.members.length} active member(s)
                </div>
                {isCoordinator && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleStartSharing}
                      className="rounded-lg bg-[#1E5631] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      {plan ? "Run New Allocation" : "Start Water Sharing"}
                    </button>
                    {plan && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleReplan("normal")}
                          className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          Normal Supply
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReplan("shortage")}
                          className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          30% Shortage
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReplan("power_cut")}
                          className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          Power Cut Replan
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {!plan ? (
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-6 text-center text-sm text-[var(--color-text-muted)]">
                  No allocation run recorded yet for this group.{" "}
                  {isCoordinator
                    ? "Click 'Start Water Sharing' above to run NeerNeeti on active member parcels."
                    : "Waiting for the group coordinator to start a water-sharing session."}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
                      <div className="text-xs text-[var(--color-text-muted)]">Demand Covered</div>
                      <div className="text-2xl font-serif font-bold">{plan.supply_summary.covered_pct}%</div>
                    </div>
                    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
                      <div className="text-xs text-[var(--color-text-muted)]">Available Supply</div>
                      <div className="text-2xl font-serif font-bold text-[#1E5631]">
                        {Math.round(plan.supply_summary.supply_L)} L
                      </div>
                    </div>
                    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
                      <div className="text-xs text-[var(--color-text-muted)]">Weather Context</div>
                      <div className="text-sm font-bold mt-1">
                        ET₀ {plan.et0_today_mm} mm · Rain {plan.rain_next_48h_mm} mm ({plan.weather_source})
                      </div>
                    </div>
                    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
                      <div className="text-xs text-[var(--color-text-muted)]">Total Requested</div>
                      <div className="text-2xl font-serif font-bold">
                        {Math.round(plan.supply_summary.total_demand_L)} L
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] uppercase">
                        <tr>
                          <th className="p-3">Farmer / Parcel</th>
                          <th className="p-3">Crop (Stage)</th>
                          <th className="p-3">NeedScore</th>
                          <th className="p-3">Scheduled Turns</th>
                          <th className="p-3">Recommended</th>
                          <th className="p-3">Explanation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)]">
                        {plan.plots.map((p) => {
                          const col = TIER_COLORS[p.tier] || TIER_COLORS.Medium;
                          return (
                            <tr key={p.id}>
                              <td className="p-3 font-semibold">
                                {p.farmer} · {p.parcel_name} ({p.area_acre} ac)
                              </td>
                              <td className="p-3">
                                {p.crop_en} ({p.stage})
                              </td>
                              <td className="p-3">
                                <span
                                  className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                                  style={{ backgroundColor: col.bg, color: col.fg }}
                                >
                                  {p.tier} ({Math.round(p.need * 100)})
                                </span>
                              </td>
                              <td className="p-3 font-mono">
                                {p.slots?.length > 0
                                  ? p.slots.map(([s, e]) => `${fmtMin(s)}–${fmtMin(e)}`).join(", ")
                                  : "No turn"}
                              </td>
                              <td className="p-3 font-bold">{Math.round(p.litres)} L</td>
                              <td className="p-3 text-[var(--color-text-muted)] max-w-xs">{p.reason_en}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* SECTION 2: JALA-NAKSHA MAP */}
          {section === "water_map" && (
            <div className="space-y-4">
              {plan && (
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs font-semibold">
                    Plan Time Slider: <span className="font-mono text-sm">{fmtMin(sliderMin)}</span>
                  </div>
                  <input
                    type="range"
                    min={360}
                    max={1200}
                    step={5}
                    value={sliderMin}
                    onChange={(e) => setSliderMin(Number(e.target.value))}
                    className="w-64 accent-[var(--color-sidebar-bg)]"
                  />
                </div>
              )}

              {mappedMembers.length === 0 && detail.source?.lat == null ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center space-y-2">
                  <MapPin className="w-8 h-8 text-amber-700 mx-auto" />
                  <h3 className="font-serif font-bold text-lg">Location Not Mapped</h3>
                  <p className="text-xs text-amber-900">
                    No parcel boundaries or borewell coordinates have been entered yet. Add your parcel GeoJSON
                    polygon below to display real boundaries on Jala-Naksha.
                  </p>
                </div>
              ) : (
                <div
                  ref={mapContainerRef}
                  className="h-[440px] w-full rounded-xl border border-[var(--color-border)] shadow-xs z-0"
                />
              )}

              {unmappedMembers.length > 0 && (
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4 text-xs">
                  <strong>Location not mapped ({unmappedMembers.length}):</strong>{" "}
                  {unmappedMembers.map((m) => `${m.name} (${m.parcel_name || "No parcel"})`).join(", ")}
                </div>
              )}

              {myMember?.parcel_id && (
                <form
                  onSubmit={handleSaveGeometry}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4 space-y-2"
                >
                  <div className="text-xs font-bold uppercase text-[var(--color-text-muted)]">
                    Add / Update GeoJSON Boundary for Your Parcel ({myMember.parcel_name})
                  </div>
                  <textarea
                    rows={2}
                    value={geomJsonInput}
                    onChange={(e) => setGeomJsonInput(e.target.value)}
                    placeholder='{"type":"Polygon","coordinates":[[[75.921,14.464],[75.922,14.464],[75.922,14.465],[75.921,14.465],[75.921,14.464]]]}'
                    className="w-full rounded-lg border border-[var(--color-border)] bg-white p-2 font-mono text-xs"
                  />
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-[#1E5631] text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Parcel Geometry
                  </button>
                </form>
              )}
            </div>
          )}

          {/* SECTION 3: SABHA MODE */}
          {section === "sabha_mode" && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-serif text-lg font-bold">
                    {detail.sabha
                      ? `Sabha Quorum: ${detail.sabha.agree_count} / ${detail.sabha.quorum_required}`
                      : "No Active Sabha Session"}
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Eligible participants are frozen when Sabha opens. Quorum reached does not auto-approve without
                    explicit confirmation.
                  </p>
                </div>
                {isCoordinator && plan && (
                  <button
                    type="button"
                    onClick={handleOpenSabha}
                    className="rounded-xl bg-[#16241F] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Open Sabha Session
                  </button>
                )}
              </div>

              {detail.sabha && (
                <>
                  <div className="text-xs font-semibold">
                    Status: <span className="uppercase">{detail.sabha.status}</span> · Eligible Members:{" "}
                    {detail.sabha.eligible_farmer_ids.length}
                  </div>
                  {detail.sabha.status === "open" && (
                    <div className="space-y-2 max-w-md">
                      <input
                        value={sabhaConcern}
                        onChange={(e) => setSabhaConcern(e.target.value)}
                        placeholder="Optional concern or note..."
                        className="w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleVote("agree")}
                          className="flex-1 rounded-lg bg-[#1E5631] py-2 text-xs font-semibold text-white cursor-pointer"
                        >
                          Vote Agree
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVote("concern")}
                          className="flex-1 rounded-lg border border-amber-400 bg-amber-50 py-2 text-xs font-semibold text-amber-900 cursor-pointer"
                        >
                          Raise Concern
                        </button>
                      </div>
                      {isCoordinator && detail.sabha.quorum_reached && (
                        <button
                          type="button"
                          onClick={handleConfirmSabha}
                          className="w-full rounded-lg bg-[#16241F] py-2 text-xs font-semibold text-white cursor-pointer"
                        >
                          Confirm Group Decision
                        </button>
                      )}
                    </div>
                  )}

                  {detail.sabha.votes?.length > 0 && (
                    <div className="space-y-1.5 text-xs pt-2 border-t border-[var(--color-border)]">
                      {detail.sabha.votes.map((v) => (
                        <div key={v.id} className="rounded-lg bg-white border border-[var(--color-border)] px-3 py-2">
                          <strong>{v.farmer_name}</strong> voted <strong>{v.vote}</strong>
                          {v.concern ? ` — "${v.concern}"` : ""}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* SECTION 4: FAIRSHARE LEDGER */}
          {section === "water_ledger" && (
            <div className="space-y-4">
              {detail.receipts?.length === 0 ? (
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-6 text-center text-sm text-[var(--color-text-muted)]">
                  No allocation receipts recorded yet for this borewell group.
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] uppercase">
                        <tr>
                          <th className="p-3">Date</th>
                          <th className="p-3">Farmer</th>
                          <th className="p-3">Recommended</th>
                          <th className="p-3">Allocated</th>
                          <th className="p-3">Reported Delivery</th>
                          <th className="p-3">Measured Delivery</th>
                          <th className="p-3">SHA-256 Digest</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)]">
                        {detail.receipts.map((r) => (
                          <tr key={r.id}>
                            <td className="p-3">{new Date(r.created_at).toLocaleDateString()}</td>
                            <td className="p-3 font-semibold">{r.farmer_name}</td>
                            <td className="p-3">{Math.round(r.recommended_L)} L</td>
                            <td className="p-3 font-bold">{Math.round(r.allocated_L)} L</td>
                            <td className="p-3">
                              {r.reported_delivered_L != null ? `${Math.round(r.reported_delivered_L)} L` : "Not recorded"}
                            </td>
                            <td className="p-3">
                              {r.measured_delivered_L != null ? `${Math.round(r.measured_delivered_L)} L` : "Not recorded"}
                            </td>
                            <td className="p-3 font-mono text-[10px]">{r.entry_hash.slice(0, 14)}…</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <form
                    onSubmit={handleRecordDelivery}
                    className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4 grid gap-3 sm:grid-cols-5 items-end"
                  >
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Receipt</label>
                      <select
                        value={deliveryReceiptId}
                        onChange={(e) => setDeliveryReceiptId(e.target.value)}
                        className="w-full rounded-lg border border-[var(--color-border)] bg-white px-2 py-1.5 text-xs"
                      >
                        {detail.receipts.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.farmer_name} ({Math.round(r.allocated_L)} L)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Type</label>
                      <select
                        value={deliveryType}
                        onChange={(e) => setDeliveryType(e.target.value)}
                        className="w-full rounded-lg border border-[var(--color-border)] bg-white px-2 py-1.5 text-xs"
                      >
                        <option value="reported">Reported</option>
                        <option value="measured">Measured</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Actual Litres</label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={deliveryLitres}
                        onChange={(e) => setDeliveryLitres(e.target.value)}
                        placeholder="e.g. 12000"
                        className="w-full rounded-lg border border-[var(--color-border)] bg-white px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Note / Evidence</label>
                      <input
                        value={deliveryNote}
                        onChange={(e) => setDeliveryNote(e.target.value)}
                        placeholder="Meter / farmer note"
                        className="w-full rounded-lg border border-[var(--color-border)] bg-white px-2 py-1.5 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#1E5631] py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      Record Delivery
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          {/* SECTION 5: MRIDA SOIL INTELLIGENCE */}
          {section === "soil_assist" && (
            <div className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                {/* Field Observation */}
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-4">
                  <h3 className="font-serif text-lg font-bold">Farmer Soil Observation</h3>
                  {myMember?.parcel_id ? (
                    <>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        Your parcel: <strong>{myMember.parcel_name}</strong> · Current depletion: {myMember.dr_mm} mm
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {["crumbles", "loose_ball", "sticky"].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setSoilChoice(c)}
                            className={`rounded-lg py-2 text-xs font-semibold capitalize cursor-pointer ${
                              soilChoice === c
                                ? "bg-[var(--color-sidebar-bg)] text-white"
                                : "border border-[var(--color-border)] bg-white"
                            }`}
                          >
                            {c.replace("_", " ")}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveSoilObservation}
                        className="w-full rounded-lg bg-[var(--color-success)] py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        Save Soil Observation
                      </button>
                    </>
                  ) : (
                    <p className="text-xs text-[var(--color-text-muted)]">No parcel associated with your membership.</p>
                  )}
                </div>

                {/* Experimental Photo Check */}
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-3">
                  <h3 className="font-serif text-lg font-bold flex items-center gap-2">
                    <Camera className="w-4 h-4" /> Experimental Visual Soil Assessment
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Photograph-based soil assessment is an indicative feature and does not replace laboratory testing or
                    calibrated moisture measurements.
                  </p>
                  <div className="text-xs font-semibold">
                    Calibration Status: {photoStatus?.calibrated ? "Calibrated" : "Needs Dry & Wet calibration"}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="cursor-pointer rounded-lg border border-[var(--color-border)] bg-white p-2 text-center font-semibold">
                      Calibrate Dry
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleSoilPhotoCalibrate("dry", e.target.files?.[0])}
                      />
                    </label>
                    <label className="cursor-pointer rounded-lg border border-[var(--color-border)] bg-white p-2 text-center font-semibold">
                      Calibrate Wet
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleSoilPhotoCalibrate("wet", e.target.files?.[0])}
                      />
                    </label>
                  </div>
                  <label className="block cursor-pointer rounded-lg bg-[var(--color-sidebar-bg)] py-2 text-center text-xs font-semibold text-white">
                    Analyze Soil Photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleSoilPhotoAnalyze(e.target.files?.[0])}
                    />
                  </label>
                  {photoResult && (
                    <div className="rounded-lg border border-[var(--color-border)] bg-white p-3 text-xs">
                      Suggested (indicative): <strong>{photoResult.class || "Uncalibrated"}</strong> (
                      {photoResult.confidence})
                    </div>
                  )}
                </div>
              </div>

              {/* Soil Test Profile Entry */}
              {myMember?.parcel_id && (
                <form
                  onSubmit={handleSaveSoilProfile}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-3"
                >
                  <h3 className="font-serif text-lg font-bold">Record Soil Test Profile (Leave unknown fields blank)</h3>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      required
                      value={spType}
                      onChange={(e) => setSpType(e.target.value)}
                      placeholder="Soil Type (e.g. Red Loam)"
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      value={spTexture}
                      onChange={(e) => setSpTexture(e.target.value)}
                      placeholder="Texture (optional)"
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="date"
                      value={spDate}
                      onChange={(e) => setSpDate(e.target.value)}
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="0.1"
                      value={spPh}
                      onChange={(e) => setSpPh(e.target.value)}
                      placeholder="pH (optional)"
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={spEc}
                      onChange={(e) => setSpEc(e.target.value)}
                      placeholder="EC dS/m (optional)"
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={spOc}
                      onChange={(e) => setSpOc(e.target.value)}
                      placeholder="Organic Carbon % (optional)"
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="1"
                      value={spN}
                      onChange={(e) => setSpN(e.target.value)}
                      placeholder="Nitrogen kg/ha (optional)"
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="1"
                      value={spP}
                      onChange={(e) => setSpP(e.target.value)}
                      placeholder="Phosphorus kg/ha (optional)"
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="1"
                      value={spK}
                      onChange={(e) => setSpK(e.target.value)}
                      placeholder="Potassium kg/ha (optional)"
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                  <input
                    value={spNotes}
                    onChange={(e) => setSpNotes(e.target.value)}
                    placeholder="Field notes (optional)"
                    className="w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#1E5631] text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Soil Profile
                  </button>
                </form>
              )}

              {/* Saved Soil Profiles */}
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-2">
                <h3 className="font-serif text-base font-bold">Persisted Soil Profiles ({soilData.soil_profiles.length})</h3>
                {soilData.soil_profiles.length === 0 ? (
                  <p className="text-xs text-[var(--color-text-muted)]">No soil test profiles recorded yet.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {soilData.soil_profiles.map((sp) => (
                      <div key={sp.id} className="rounded-lg bg-white border border-[var(--color-border)] p-3">
                        <strong>{sp.parcel_name}</strong> ({sp.farmer_name}) · {sp.soil_type}
                        {sp.ph != null ? ` · pH ${sp.ph}` : ""}
                        {sp.ec != null ? ` · EC ${sp.ec}` : ""}
                        {sp.organic_carbon != null ? ` · OC ${sp.organic_carbon}%` : ""}
                        <span className="text-[var(--color-text-muted)] ml-2">Source: {sp.source}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
