import React, { useCallback, useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Droplets,
  MapPin,
  Users,
  BookOpen,
  Sprout,
  ShieldCheck,
  AlertTriangle,
  Plus,
  RefreshCw,
  CheckCircle2,
  Camera,
} from "lucide-react";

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

export default function NeerNeetiWorkspace({ section = "water_management", apiBase }) {
  const [plan, setPlan] = useState(null);
  const [scenario, setScenario] = useState("normal");
  const [mapData, setMapData] = useState(null);
  const [ledger, setLedger] = useState(null);
  const [passbook, setPassbook] = useState(null);
  const [wsLive, setWsLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const [sliderMin, setSliderMin] = useState(400);

  // VasudhaMithra verified land records import
  const [vmRecords, setVmRecords] = useState([]);
  const [selectedVmId, setSelectedVmId] = useState("");
  const [onboardCrop, setOnboardCrop] = useState("ragi");
  const [onboardSoil, setOnboardSoil] = useState("red_loam");

  // Add farmer modal
  const [showAdd, setShowAdd] = useState(false);
  const [newFarmer, setNewFarmer] = useState("");
  const [newAcres, setNewAcres] = useState("1.0");
  const [newCrop, setNewCrop] = useState("ragi");

  // Soil & Photo Assist
  const [soilPlotId, setSoilPlotId] = useState("A");
  const [soilChoice, setSoilChoice] = useState("crumbles");
  const [photoStatus, setPhotoStatus] = useState(null);
  const [photoResult, setPhotoResult] = useState(null);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const overlayLayerRef = useRef(null);
  const lastPlanPostRef = useRef(0);

  const loadAll = useCallback(async ({ skipPlanPost = false } = {}) => {
    setLoading((prev) => (plan ? prev : true));
    try {
      const planPromise = skipPlanPost
        ? Promise.resolve(null)
        : (() => {
            lastPlanPostRef.current = Date.now();
            return fetch("/neerneeti-api/plan", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ledger_days: 14 }),
            });
          })();

      const [pRes, mRes, lRes, pbRes] = await Promise.all([
        planPromise,
        fetch("/neerneeti-api/map"),
        fetch("/neerneeti-api/ledger?days=14"),
        fetch("/neerneeti-api/passbook/verify"),
      ]);
      if (pRes && pRes.ok) {
        setPlan(await pRes.json());
        setScenario("normal");
      }
      if (mRes.ok) setMapData(await mRes.json());
      if (lRes.ok) setLedger(await lRes.json());
      if (pbRes.ok) setPassbook(await pbRes.json());
    } catch (e) {
      setMsg(`NeerNeeti backend error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadVmRecords = useCallback(async () => {
    try {
      const token = localStorage.getItem("vasudha_token");
      const headers = token ? { Authorization: `Bearer ${token}`, "X-Role": "officer" } : { "X-Role": "officer" };
      const res = await fetch(`${apiBase}/records?limit=50`, { headers });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.records || [];
        setVmRecords(list);
        if (list.length > 0 && !selectedVmId) {
          setSelectedVmId(list[0].record_id || list[0].id || "");
        }
      }
    } catch {}
  }, [apiBase, selectedVmId]);

  useEffect(() => {
    loadAll();
    loadVmRecords();
  }, [loadAll, loadVmRecords]);

  // WebSocket live sync
  useEffect(() => {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    let ws;
    try {
      ws = new WebSocket(`${proto}//${window.location.host}/neerneeti-ws`);
      ws.onopen = () => setWsLive(true);
      ws.onclose = () => setWsLive(false);
      ws.onmessage = (ev) => {
        try {
          const evt = JSON.parse(ev.data);
          if (evt.event_type && evt.event_type !== "hello") {
            // Avoid infinite loop if this client just posted /plan within the last 2s
            if (Date.now() - lastPlanPostRef.current < 2000) return;
            loadAll({ skipPlanPost: true });
          }
        } catch {}
      };
    } catch {}
    return () => ws?.close();
  }, [loadAll]);

  // Soil photo status
  useEffect(() => {
    if (section !== "soil_assist") return;
    fetch(`/neerneeti-api/soil-photo/plots/${soilPlotId}/status`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setPhotoStatus)
      .catch(() => {});
  }, [section, soilPlotId]);

  // Jala-Naksha Leaflet Map — initialize once when mapData is ready (no flicker)
  useEffect(() => {
    if (section !== "water_map" || !mapData || !mapContainerRef.current) return;
    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [mapData.borewell.lat, mapData.borewell.lng],
        zoom: 16,
      });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);
      overlayLayerRef.current = L.layerGroup().addTo(map);
      if (mapData.bounds) {
        map.fitBounds(mapData.bounds, { padding: [24, 24] });
      }
      mapInstanceRef.current = map;
    }
  }, [section, mapData]);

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

  // Update Jala-Naksha vector overlays smoothly without recreating the map
  useEffect(() => {
    if (section !== "water_map" || !mapData || !overlayLayerRef.current) return;
    const layer = overlayLayerRef.current;
    layer.clearLayers();

    const bwIcon = L.divIcon({
      html: `<div style="background:#1D8374;color:#fff;border:2px solid #fff;border-radius:999px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;font-weight:bold;box-shadow:0 2px 6px rgba(0,0,0,0.3)">💧</div>`,
      className: "",
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    L.marker([mapData.borewell.lat, mapData.borewell.lng], { icon: bwIcon })
      .bindTooltip(`Shared Borewell (${mapData.borewell.label})`)
      .addTo(layer);

    const planById = new Map((plan?.plots || []).map((p) => [p.id, p]));
    mapData.plots.forEach((p) => {
      const pp = planById.get(p.id);
      const col = TIER_COLORS[pp?.tier || "Medium"]?.bg || "#1D8374";
      const isReceiving = pp?.slots?.some(([s, e]) => sliderMin >= s && sliderMin <= e);

      if (p.geometry?.coordinates?.[0]) {
        const latlngs = p.geometry.coordinates[0].map(([lng, lat]) => [lat, lng]);
        L.polygon(latlngs, {
          color: isReceiving ? "#D9714B" : "#16241F",
          weight: isReceiving ? 4 : 2,
          fillColor: col,
          fillOpacity: isReceiving ? 0.65 : 0.4,
        })
          .bindTooltip(`${p.id} · ${p.farmer} (${p.area_acre} ac, ${p.distance_m ?? "—"} m)`)
          .addTo(layer);
      }
      if (p.centroid) {
        L.polyline(
          [
            [mapData.borewell.lat, mapData.borewell.lng],
            [p.centroid.lat, p.centroid.lng],
          ],
          {
            color: isReceiving ? "#D9714B" : "#1D8374",
            weight: isReceiving ? 4 : 2,
            dashArray: isReceiving ? "10 6" : "4 6",
          },
        ).addTo(layer);
      }
    });
  }, [section, mapData, plan, sliderMin]);

  const handleScenario = async (sc) => {
    setScenario(sc);
    if (!plan) return;
    if (sc === "normal") {
      await loadAll();
      return;
    }
    const body =
      sc === "shortage"
        ? { type: "shortage", params: { pct: 30 }, at_time_min: 485 }
        : { type: "power_cut", params: { cut_start_min: 480, cut_end_min: 510 }, at_time_min: 480 };
    const res = await fetch(`/neerneeti-api/plan/${plan.id}/replan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) setPlan(await res.json());
  };

  const toggleShield = async () => {
    if (!plan) return;
    await fetch("/neerneeti-api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tail_end_shield: !plan.tail_end_shield }),
    });
    await loadAll();
  };

  const setLifeline = async (pct) => {
    await fetch("/neerneeti-api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lifeline_pct: pct }),
    });
    await loadAll();
  };

  const handleAddFarmer = async (e) => {
    e.preventDefault();
    if (!newFarmer.trim()) return;
    const res = await fetch("/neerneeti-api/plots", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        farmer: newFarmer.trim(),
        crop_key: newCrop,
        soil_key: "red_loam",
        stage: "development",
        area_acre: Number(newAcres) || 1.0,
        conveyance_type: "channel",
        geometry: null,
      }),
    });
    if (res.ok) {
      setShowAdd(false);
      setNewFarmer("");
      setMsg("Farmer added & water plan updated!");
      await loadAll();
    }
  };

  const handleOnboardFromVasudha = async () => {
    const rec = vmRecords.find((r) => (r.record_id || r.id) === selectedVmId);
    if (!rec) return;
    const recId = rec.record_id || rec.id || "";
    const fields = rec.fields || {};
    const owner = fields.owner_name || `Landholder ${fields.survey_number || rec.survey_number || recId.slice(0, 6)}`;
    const areaNum = parseFloat(String(fields.plot_area || rec.area_acres || "1.2")) || 1.2;
    const res = await fetch("/neerneeti-api/plots", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        farmer: owner,
        crop_key: onboardCrop,
        soil_key: onboardSoil,
        stage: "development",
        area_acre: Math.max(0.2, Math.min(20, areaNum)),
        conveyance_type: "channel",
        geometry: null,
        notes: `Imported from VasudhaMithra Record ${recId} (Survey ${fields.survey_number || "N/A"})`,
      }),
    });
    if (res.ok) {
      const created = await res.json();
      setMsg(`Imported ${owner} (Plot ${created.id}, ${areaNum} ac) into NeerNeeti Water Allocation!`);
      await loadAll();
    }
  };

  const handleVote = async (plotId, vote) => {
    if (!plan) return;
    const res = await fetch(`/neerneeti-api/plan/${plan.id}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plot_id: plotId, vote, concern: "" }),
    });
    if (res.ok) {
      const updated = await fetch(`/neerneeti-api/plan/${plan.id}`).then((r) => r.json());
      setPlan(updated);
    }
  };

  const handleConfirmSabha = async () => {
    if (!plan) return;
    const res = await fetch(`/neerneeti-api/plan/${plan.id}/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ votes: [] }),
    });
    if (res.ok) {
      setPlan(await res.json());
      setMsg("Sabha Plan Confirmed!");
    } else {
      const err = await res.json().catch(() => ({}));
      setMsg(err.detail || "Quorum not met yet");
    }
  };

  const handleSaveSoil = async () => {
    const res = await fetch("/neerneeti-api/soil-update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plot_id: soilPlotId, choice: soilChoice }),
    });
    if (res.ok) {
      setMsg(`Updated soil depletion for Plot ${soilPlotId} & replanned!`);
      await loadAll();
    }
  };

  const handleSoilPhotoCalibrate = async (kind, file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("plot_id", soilPlotId);
    fd.append("kind", kind);
    fd.append("image", file);
    const res = await fetch("/neerneeti-api/soil-photo/calibrate", { method: "POST", body: fd });
    if (res.ok) {
      setMsg(`Calibrated ${kind} reference for Plot ${soilPlotId}`);
      const st = await fetch(`/neerneeti-api/soil-photo/plots/${soilPlotId}/status`).then((r) => r.json());
      setPhotoStatus(st);
    }
  };

  const handleSoilPhotoAnalyze = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("plot_id", soilPlotId);
    fd.append("image", file);
    const res = await fetch("/neerneeti-api/soil-photo/analyze", { method: "POST", body: fd });
    if (res.ok) setPhotoResult(await res.json());
  };

  const handleTamperDemo = async () => {
    await fetch("/neerneeti-api/passbook/tamper-demo", { method: "POST" });
    setPassbook(await fetch("/neerneeti-api/passbook/verify").then((r) => r.json()));
  };

  const handleResetDemo = async () => {
    await fetch("/neerneeti-api/reset", { method: "POST" });
    setMsg("NeerNeeti demo data restored.");
    await loadAll();
  };

  if (loading && !plan) {
    return <div className="p-8 text-sm text-[var(--color-text-muted)]">Loading NeerNeeti Water Intelligence...</div>;
  }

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
            {section === "water_ledger" && "FairShare Ledger & SHA-256 Passbook"}
            {section === "soil_assist" && "Mrida — Understand Your Soil"}
          </h1>
          <p className="text-xs text-[var(--color-text-muted)] mt-1">
            {section === "soil_assist"
              ? "Bring together soil test information, soil characteristics and farmer observations to better understand field conditions."
              : "NeerNeeti recommends. The farmer group decides. It does not control pumps."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3 py-1 text-xs font-semibold">
            <span className={`h-2 w-2 rounded-full ${wsLive ? "bg-emerald-500" : "bg-amber-400"}`} />
            {wsLive ? "Live Sync" : "REST Mode"}
          </span>
          <button
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--color-bg-tertiary)] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reset Water Demo
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-[var(--color-success-border)] bg-[var(--color-success-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--color-success)]">
          {msg}
        </div>
      )}

      {/* SECTION 1: WATER MANAGEMENT */}
      {section === "water_management" && plan && (
        <div className="space-y-6">
          {/* Import Verified Land Record from VasudhaMithra */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-accent-subtle)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase text-[var(--color-accent-text)]">
                  VasudhaMithra → NeerNeeti Bridge
                </div>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Onboard a digitized/verified land record from VasudhaMithra directly into the shared-borewell water plan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedVmId}
                  onChange={(e) => setSelectedVmId(e.target.value)}
                  className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                >
                  {vmRecords.length === 0 ? (
                    <option value="">No VasudhaMithra records yet</option>
                  ) : (
                    vmRecords.map((r, idx) => {
                      const recId = r.record_id || r.id || `rec-${idx}`;
                      return (
                        <option key={recId} value={recId}>
                          {r.fields?.survey_number || recId.slice(0, 8)} · {r.fields?.owner_name || "Owner"} ({r.status || "pending"})
                        </option>
                      );
                    })
                  )}
                </select>
                <select
                  value={onboardCrop}
                  onChange={(e) => setOnboardCrop(e.target.value)}
                  className="rounded-lg border border-[var(--color-border)] bg-white px-2 py-1.5 text-xs"
                >
                  <option value="ragi">Ragi</option>
                  <option value="paddy">Paddy</option>
                  <option value="maize">Maize</option>
                  <option value="areca">Areca (Perennial)</option>
                </select>
                <button
                  type="button"
                  disabled={!selectedVmId}
                  onClick={handleOnboardFromVasudha}
                  className="rounded-lg bg-[var(--color-accent)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-50 cursor-pointer"
                >
                  Send to Water Plan →
                </button>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                ["normal", "Normal supply"],
                ["shortage", "30% less water"],
                ["power_cut", "Power cut to 08:30"],
              ].map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => handleScenario(k)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    scenario === k
                      ? "bg-[var(--color-sidebar-bg)] text-white"
                      : "border border-[var(--color-border)] bg-white text-[var(--color-text-primary)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={toggleShield}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  plan.tail_end_shield ? "bg-[var(--color-success)] text-white" : "border border-[var(--color-border)] bg-white"
                }`}
              >
                Tail-End Shield: {plan.tail_end_shield ? "ON" : "OFF"}
              </button>
              <div className="flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-white px-2 py-1 text-xs">
                <span className="text-[var(--color-text-muted)]">Lifeline:</span>
                {[0, 0.15, 0.25, 0.35].map((pct) => (
                  <button
                    key={pct}
                    onClick={() => setLifeline(pct)}
                    className={`rounded px-2 py-0.5 font-semibold cursor-pointer ${
                      Math.abs((plan.lifeline_pct || 0) - pct) < 0.001
                        ? "bg-[var(--color-sidebar-bg)] text-white"
                        : "hover:bg-[var(--color-bg-tertiary)]"
                    }`}
                  >
                    {Math.round(pct * 100)}%
                  </button>
                ))}
              </div>
              <button
                onClick={() => setShowAdd(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-sidebar-bg)] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Farmer
              </button>
            </div>
          </div>

          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">Need Covered</div>
              <div className="text-2xl font-serif font-bold">{plan.supply_summary.covered_pct}%</div>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">Critical Plots Served</div>
              <div className="text-2xl font-serif font-bold text-[var(--color-success)]">
                {plan.supply_summary.critical_served} / {plan.supply_summary.critical_total}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">Weather (Ritu)</div>
              <div className="text-sm font-bold mt-1">
                ET₀ {plan.et0_today_mm} mm · Rain {plan.rain_next_48h_mm} mm ({plan.weather_source})
              </div>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">Sabha Quorum</div>
              <div className="text-2xl font-serif font-bold text-[var(--color-accent)]">
                {plan.agree_count || 0} / {plan.quorum}
              </div>
            </div>
          </div>

          {/* Turn Schedule Table */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] uppercase">
                <tr>
                  <th className="p-3">Plot / Farmer</th>
                  <th className="p-3">Crop (Stage)</th>
                  <th className="p-3">NeedScore</th>
                  <th className="p-3">Turn Slots</th>
                  <th className="p-3">Litres</th>
                  <th className="p-3">WhyThisTurn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {plan.plots.map((p) => {
                  const col = TIER_COLORS[p.tier] || TIER_COLORS.Medium;
                  return (
                    <tr key={p.id}>
                      <td className="p-3 font-semibold">
                        {p.id} · {p.farmer} ({p.area_acre} ac)
                      </td>
                      <td className="p-3">
                        {p.crop_en} ({p.stage})
                        {p.is_perennial && (plan.lifeline_pct || 0) > 0 && (
                          <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            Perennial lifeline
                          </span>
                        )}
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
                        {p.slots.length > 0 ? p.slots.map(([s, e]) => `${fmtMin(s)}–${fmtMin(e)}`).join(", ") : "No turn"}
                      </td>
                      <td className="p-3 font-bold">{Math.round(p.litres)} L</td>
                      <td className="p-3 text-[var(--color-text-muted)] max-w-xs">{p.reason_en}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {plan.receipts?.length > 0 && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
              <div className="text-xs font-bold uppercase text-[var(--color-text-muted)] mb-2">
                PowerPulse Replan Receipts ({plan.receipts.length})
              </div>
              <ul className="space-y-1 text-xs">
                {plan.receipts.map((r) => (
                  <li key={r.plot}>• {r.text_en}</li>
                ))}
              </ul>
            </div>
          )}

          {showAdd && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <form
                onSubmit={handleAddFarmer}
                className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-white p-6 space-y-3"
              >
                <h3 className="font-serif text-lg font-bold">Add Farmer to Shared Borewell</h3>
                <input
                  required
                  placeholder="Farmer name"
                  value={newFarmer}
                  onChange={(e) => setNewFarmer(e.target.value)}
                  className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.1"
                    value={newAcres}
                    onChange={(e) => setNewAcres(e.target.value)}
                    className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm"
                  />
                  <select
                    value={newCrop}
                    onChange={(e) => setNewCrop(e.target.value)}
                    className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm"
                  >
                    <option value="ragi">Ragi</option>
                    <option value="paddy">Paddy</option>
                    <option value="maize">Maize</option>
                    <option value="areca">Areca</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--color-sidebar-bg)] px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    Add &amp; Replan
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: JALA-NAKSHA MAP */}
      {section === "water_map" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
            <div className="text-xs font-semibold">
              Plan Time Slider: <span className="font-mono text-sm font-bold">{fmtMin(sliderMin)}</span>
            </div>
            <input
              type="range"
              min={360}
              max={1200}
              step={5}
              value={sliderMin}
              onChange={(e) => setSliderMin(Number(e.target.value))}
              className="w-64"
            />
          </div>
          <div
            ref={mapContainerRef}
            className="h-[460px] w-full rounded-xl border border-[var(--color-border)] bg-[#EBF2E7]"
          />
        </div>
      )}

      {/* SECTION 3: SABHA MODE */}
      {section === "sabha_mode" && plan && (
        <div className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold">
                Plan #{plan.id} · Status: <span className="uppercase text-[var(--color-success)]">{plan.status}</span>
              </div>
              <div className="text-xs text-[var(--color-text-muted)]">
                Quorum required: {plan.quorum} of {plan.plots.length} · Current Agree: {plan.agree_count || 0}
              </div>
            </div>
            <button
              onClick={handleConfirmSabha}
              className="rounded-xl bg-[var(--color-accent)] px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              Confirm Sabha Plan
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {plan.plots.map((p) => {
              const v = plan.votes?.find((x) => x.plot_id === p.id)?.vote || "none";
              return (
                <div key={p.id} className="rounded-xl border border-[var(--color-border)] bg-white p-4">
                  <div className="font-semibold text-sm">
                    {p.id} · {p.farmer}
                  </div>
                  <div className="text-xs text-[var(--color-text-muted)]">
                    {Math.round(p.litres)} L · Vote: <strong>{v}</strong>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => handleVote(p.id, "agree")}
                      className="flex-1 rounded-lg bg-[var(--color-success)] py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Agree
                    </button>
                    <button
                      onClick={() => handleVote(p.id, "concern")}
                      className="flex-1 rounded-lg border border-[var(--color-border)] py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      Concern
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 4: FAIRSHARE LEDGER & PASSBOOK */}
      {section === "water_ledger" && ledger && (
        <div className="space-y-4">
          {passbook && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
              <div className="text-xs font-semibold">
                SHA-256 Passbook:{" "}
                <span className={passbook.valid ? "text-[var(--color-success)]" : "text-red-600"}>
                  {passbook.valid ? "VALID" : `TAMPERED at row #${passbook.broken_index}`}
                </span>{" "}
                ({passbook.checked_count}/{passbook.total_count} entries)
              </div>
              <button
                onClick={handleTamperDemo}
                className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 cursor-pointer"
              >
                Simulate Tamper (Demo)
              </button>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ledger.pots.map((pot) => (
              <div key={pot.plot_id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
                <div className="font-bold text-sm">
                  {pot.plot_id} · {pot.farmer}
                </div>
                <div className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Received Ratio: <strong>{Math.round(pot.received_ratio * 100)}%</strong> · Fairness Nudge:{" "}
                  <strong>{pot.nudge}</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 5: SOIL & PHOTO ASSIST */}
      {section === "soil_assist" && plan && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-4">
            <h3 className="font-serif text-lg font-bold">Touch the Soil (Hand-Feel)</h3>
            <select
              value={soilPlotId}
              onChange={(e) => setSoilPlotId(e.target.value)}
              className="w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2 text-sm"
            >
              {plan.plots.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} · {p.farmer} ({p.crop_en})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              {["crumbles", "loose_ball", "sticky"].map((c) => (
                <button
                  key={c}
                  onClick={() => setSoilChoice(c)}
                  className={`rounded-lg py-2 text-xs font-semibold capitalize cursor-pointer ${
                    soilChoice === c ? "bg-[var(--color-sidebar-bg)] text-white" : "border border-[var(--color-border)] bg-white"
                  }`}
                >
                  {c.replace("_", " ")}
                </button>
              ))}
            </div>
            <button
              onClick={handleSaveSoil}
              className="w-full rounded-lg bg-[var(--color-success)] py-2 text-xs font-bold text-white cursor-pointer"
            >
              Save &amp; Refresh Water Plan
            </button>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-3">
            <h3 className="font-serif text-lg font-bold flex items-center gap-2">
              <Camera className="w-4 h-4" /> Experimental Visual Soil Assessment
            </h3>
            <p className="text-xs text-[var(--color-text-muted)]">
              Photograph-based soil assessment is an indicative feature and does not replace laboratory testing or calibrated moisture measurements. Calibrate Dry &amp; Wet reference photos per plot; EXIF location is stripped locally.
            </p>
            <div className="text-xs font-semibold">
              Calibration Status:{" "}
              {photoStatus?.calibrated ? (
                <span className="text-[var(--color-success)]">Calibrated</span>
              ) : (
                <span className="text-[var(--color-accent-text)]">Needs Dry &amp; Wet calibration</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="cursor-pointer rounded-lg border border-[var(--color-border)] bg-white p-2 text-center font-semibold">
                Calibrate Dry
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleSoilPhotoCalibrate("dry", e.target.files?.[0])} />
              </label>
              <label className="cursor-pointer rounded-lg border border-[var(--color-border)] bg-white p-2 text-center font-semibold">
                Calibrate Wet
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleSoilPhotoCalibrate("wet", e.target.files?.[0])} />
              </label>
            </div>
            <label className="block cursor-pointer rounded-lg bg-[var(--color-sidebar-bg)] py-2 text-center text-xs font-semibold text-white">
              Analyze Soil Photo
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleSoilPhotoAnalyze(e.target.files?.[0])} />
            </label>
            {photoResult && (
              <div className="rounded-lg border border-[var(--color-border)] bg-white p-3 text-xs">
                Suggested: <strong>{photoResult.class || "Uncalibrated"}</strong> ({photoResult.confidence})
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
