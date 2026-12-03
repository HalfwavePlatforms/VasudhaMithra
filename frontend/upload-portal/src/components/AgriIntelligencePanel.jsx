import React, { useCallback, useEffect, useState } from "react";
import {
  Sprout,
  CloudRain,
  Headphones,
  Download,
  Bell,
  ExternalLink,
  AlertTriangle,
  Mic,
} from "lucide-react";
import { ensureNeerNeetiToken } from "./JoinBorewellPage";

export default function AgriIntelligencePanel({
  user,
  section = "crops_fasal", // "crops_fasal" | "weather_ritu" | "sahay_services"
  onOpenVoice,
}) {
  const [token, setToken] = useState(null);
  const [parcels, setParcels] = useState([]);
  const [selectedParcelId, setSelectedParcelId] = useState("");
  const [season, setSeason] = useState("Kharif");
  const [fasalData, setFasalData] = useState(null);
  const [myCrops, setMyCrops] = useState([]);
  const [rituData, setRituData] = useState(null);
  const [sahayData, setSahayData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const [errMsg, setErrMsg] = useState(null);

  // Add crop plan form
  const [cropKey, setCropKey] = useState("ragi");
  const [variety, setVariety] = useState("");
  const [sowingDate, setSowingDate] = useState("");
  const [stage, setStage] = useState("development");
  const [areaAcre, setAreaAcre] = useState("1.0");
  const [irrigMethod, setIrrigMethod] = useState("channel");

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrMsg(null);
    try {
      const tok = await ensureNeerNeetiToken(user);
      setToken(tok);
      const headers = tok ? { Authorization: `Bearer ${tok}` } : {};

      if (section === "crops_fasal") {
        const [pRes, cRes] = await Promise.all([
          fetch("/neerneeti-api/groups/my-parcels", { headers }),
          fetch("/neerneeti-api/agri/crops", { headers }),
        ]);
        let pid = selectedParcelId;
        if (pRes.ok) {
          const plist = (await pRes.json()).parcels || [];
          setParcels(plist);
          if (plist.length > 0 && !pid) {
            pid = plist[0].id;
            setSelectedParcelId(pid);
          }
        }
        if (cRes.ok) setMyCrops((await cRes.json()).crops || []);
        const q = pid ? `?parcel_id=${encodeURIComponent(pid)}&season=${encodeURIComponent(season)}` : `?season=${encodeURIComponent(season)}`;
        const fRes = await fetch(`/neerneeti-api/agri/fasal/recommendations${q}`, { headers });
        if (fRes.ok) setFasalData(await fRes.json());
      } else if (section === "weather_ritu") {
        const wRes = await fetch("/neerneeti-api/agri/ritu/weather");
        if (wRes.ok) setRituData(await wRes.json());
      } else if (section === "sahay_services") {
        const sRes = await fetch("/neerneeti-api/agri/sahay/overview", { headers });
        if (sRes.ok) setSahayData(await sRes.json());
      }
    } catch {
      setErrMsg("Unable to load agricultural intelligence data. Please check backend connection.");
    } finally {
      setLoading(false);
    }
  }, [user, section, selectedParcelId, season]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddCrop = async (e) => {
    e.preventDefault();
    if (!selectedParcelId || !token) return;
    setErrMsg(null);
    const res = await fetch("/neerneeti-api/agri/crops", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        parcel_id: selectedParcelId,
        crop_key: cropKey,
        variety,
        sowing_date: sowingDate,
        stage,
        cultivated_area_acre: Number(areaAcre) || 1.0,
        irrigation_method: irrigMethod,
        season,
      }),
    });
    if (res.ok) {
      setMsg("Crop plan saved to your parcel.");
      setVariety("");
      await loadData();
    } else {
      const err = await res.json().catch(() => ({}));
      setErrMsg(err.detail || "Could not save crop plan.");
    }
  };

  const handleDownloadReport = async () => {
    if (!token) return;
    const res = await fetch("/neerneeti-api/groups/my/report", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vasudha_mithra_farm_report_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-label-muted)]">
          VASUDHA MITHRA ·{" "}
          {section === "crops_fasal"
            ? "FASAL CROP INTELLIGENCE"
            : section === "weather_ritu"
            ? "RITU CLIMATE INTELLIGENCE"
            : "SAHAY FARMER ASSISTANCE"}
        </span>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[var(--color-text-primary)]">
          {section === "crops_fasal" && "Fasal — Understand Your Crops"}
          {section === "weather_ritu" && "Ritu — Understand Your Local Climate"}
          {section === "sahay_services" && "Sahay — Agricultural Information and Support"}
        </h1>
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
        <div className="p-8 text-sm text-[var(--color-text-muted)]">Loading module data…</div>
      ) : (
        <>
          {/* MODULE C: FASAL — CROP INTELLIGENCE */}
          {section === "crops_fasal" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
                <select
                  value={selectedParcelId}
                  onChange={(e) => setSelectedParcelId(e.target.value)}
                  className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  {parcels.length === 0 ? (
                    <option value="">Default 1.0 ac estimate (no parcel yet)</option>
                  ) : (
                    parcels.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.area_acre} ac)
                      </option>
                    ))
                  )}
                </select>
                <select
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  <option value="Kharif">Kharif</option>
                  <option value="Rabi">Rabi</option>
                  <option value="Summer">Summer</option>
                </select>
              </div>

              {fasalData && (
                <div className="space-y-3">
                  <div className="text-xs text-[var(--color-text-muted)]">{fasalData.disclaimer}</div>
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {fasalData.recommendations.map((rec) => (
                      <div
                        key={rec.crop_key}
                        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="font-serif text-base font-bold flex items-center gap-1.5">
                            <Sprout className="w-4 h-4 text-[#1E5631]" /> {rec.crop_en} ({rec.crop_kn})
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EAF4EE] text-[#1E5631]">
                            {rec.suitability}
                          </span>
                        </div>
                        <div className="text-xs font-semibold">
                          Est. cycle demand: {Math.round(rec.estimated_cycle_demand_L).toLocaleString()} L
                        </div>
                        <ul className="text-xs text-[var(--color-text-muted)] space-y-1">
                          {rec.reasons.map((r, i) => (
                            <li key={i}>• {r}</li>
                          ))}
                        </ul>
                        <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                          Risk: {rec.risk}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {parcels.length > 0 && (
                <form
                  onSubmit={handleAddCrop}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-3"
                >
                  <h3 className="font-serif text-lg font-bold">Add Crop Plan to Your Parcel</h3>
                  <div className="grid gap-3 sm:grid-cols-5">
                    <select
                      value={cropKey}
                      onChange={(e) => setCropKey(e.target.value)}
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    >
                      <option value="ragi">Ragi</option>
                      <option value="paddy">Paddy</option>
                      <option value="maize">Maize</option>
                      <option value="tomato">Tomato</option>
                      <option value="areca">Areca</option>
                    </select>
                    <input
                      value={variety}
                      onChange={(e) => setVariety(e.target.value)}
                      placeholder="Variety (optional)"
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="date"
                      value={sowingDate}
                      onChange={(e) => setSowingDate(e.target.value)}
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                    <select
                      value={stage}
                      onChange={(e) => setStage(e.target.value)}
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    >
                      <option value="initial">Initial</option>
                      <option value="development">Development</option>
                      <option value="mid">Mid-season</option>
                      <option value="late">Late-season</option>
                    </select>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={areaAcre}
                      onChange={(e) => setAreaAcre(e.target.value)}
                      placeholder="Acres"
                      className="rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#1E5631] text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Crop Plan
                  </button>
                </form>
              )}

              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-2">
                <h3 className="font-serif text-base font-bold">My Saved Crop Plans ({myCrops.length})</h3>
                {myCrops.length === 0 ? (
                  <p className="text-xs text-[var(--color-text-muted)]">
                    No crops have been registered yet. Add a crop above to track growth stages.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {myCrops.map((c) => (
                      <div key={c.id} className="rounded-lg bg-white border border-[var(--color-border)] p-3">
                        <strong>{c.parcel_name}</strong> · {c.crop_en} ({c.stage}) · {c.cultivated_area_acre} ac ·{" "}
                        {c.season} {c.variety ? `· ${c.variety}` : ""}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MODULE E: RITU — CLIMATE INTELLIGENCE */}
          {section === "weather_ritu" && rituData && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5">
                  <div className="text-xs text-[var(--color-text-muted)]">Reference Evapotranspiration (ET₀)</div>
                  <div className="text-3xl font-serif font-bold mt-1">{rituData.et0_today_mm} mm/day</div>
                </div>
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5">
                  <div className="text-xs text-[var(--color-text-muted)]">48-Hour Rain Forecast</div>
                  <div className="text-3xl font-serif font-bold mt-1">{rituData.rain_next_48h_mm} mm</div>
                </div>
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5">
                  <div className="text-xs text-[var(--color-text-muted)]">Data Source &amp; Status</div>
                  <div className="text-lg font-bold mt-1 uppercase">{rituData.source}</div>
                  <div className="text-[11px] text-[var(--color-text-muted)]">
                    Alert: {rituData.alert_level}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-2">
                <h3 className="font-serif text-lg font-bold flex items-center gap-2">
                  <CloudRain className="w-5 h-5 text-[#1E5631]" /> Irrigation Climate Advisory
                </h3>
                <p className="text-sm">{rituData.irrigation_advisory}</p>
                <p className="text-xs text-[var(--color-text-muted)] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> {rituData.disclaimer}
                </p>
              </div>
            </div>
          )}

          {/* MODULE F: SAHAY — FARMER ASSISTANCE */}
          {section === "sahay_services" && sahayData && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
                  <div className="text-xs text-[var(--color-text-muted)]">Registered Parcels</div>
                  <div className="text-2xl font-serif font-bold">{sahayData.parcel_count}</div>
                </div>
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4">
                  <div className="text-xs text-[var(--color-text-muted)]">Active Crop Plans</div>
                  <div className="text-2xl font-serif font-bold">{sahayData.crop_count}</div>
                </div>
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-4 flex flex-col justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadReport}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1E5631] py-2 px-3 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Farm &amp; Water Report
                  </button>
                  {onOpenVoice && (
                    <button
                      type="button"
                      onClick={onOpenVoice}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1E5631] py-1.5 px-3 text-xs font-semibold text-[#1E5631] cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5" /> Open Citizen Voice Query
                    </button>
                  )}
                </div>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-3">
                  <h3 className="font-serif text-lg font-bold flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#1E5631]" /> Real-Time Notifications ({sahayData.notifications.length})
                  </h3>
                  {sahayData.notifications.length === 0 ? (
                    <p className="text-xs text-[var(--color-text-muted)]">No group notifications yet.</p>
                  ) : (
                    <div className="space-y-2 text-xs max-h-64 overflow-y-auto custom-scrollbar">
                      {sahayData.notifications.map((n) => (
                        <div key={n.id} className="rounded-lg bg-white border border-[var(--color-border)] p-2.5">
                          <div className="font-semibold">{n.summary}</div>
                          <div className="text-[10px] text-[var(--color-text-muted)]">
                            {n.group_name} · {new Date(n.created_at).toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 space-y-3">
                  <h3 className="font-serif text-lg font-bold flex items-center gap-2">
                    <Headphones className="w-4 h-4 text-[#1E5631]" /> Official Agricultural Schemes
                  </h3>
                  <p className="text-[11px] text-[var(--color-text-muted)]">{sahayData.scheme_disclaimer}</p>
                  <div className="space-y-2 text-xs">
                    {sahayData.schemes.map((s) => (
                      <div key={s.name} className="rounded-lg bg-white border border-[var(--color-border)] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <strong>{s.name}</strong>
                          <a
                            href={s.official_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#1E5631] font-semibold hover:underline shrink-0"
                          >
                            Official Portal <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="text-[var(--color-text-muted)] mt-1">{s.summary}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
