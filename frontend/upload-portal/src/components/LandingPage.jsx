import React, { useState, useEffect } from "react";
import {
  Menu,
  X,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Layers,
  Sprout,
  Droplets,
  CloudRain,
  Compass,
  FileCheck2,
  Headphones,
  ShieldCheck,
  Sparkles,
  BookOpen,
} from "lucide-react";

const MODULE_CARDS = [
  {
    code: "BHOOMI",
    title: "Land Intelligence",
    route: "/app/land",
    image: "/images/landing/module-bhoomi.jpg",
    alt: "Aerial view of Indian agricultural land parcels and field boundaries",
    status: "Live",
    description:
      "Land records, multilingual OCR extraction, human document verification, GIS parcel boundaries and QR farm identity.",
  },
  {
    code: "MRIDA",
    title: "Soil Intelligence",
    route: "/app/soil",
    image: "/images/landing/module-mrida.jpg",
    alt: "Farmer hands inspecting dark fertile agricultural soil",
    status: "Live",
    description:
      "Soil test information, farmer-confirmed soil observations, moisture condition and experimental photo-assisted checks.",
  },
  {
    code: "FASAL",
    title: "Crop Intelligence",
    route: "/app/crops",
    image: "/images/landing/module-fasal.jpg",
    alt: "Lush green Indian ragi and maize crop rows in sunlight",
    status: "Live",
    description:
      "Crop profiles, growth-stage tracking, crop calendars and NeedScore-backed water demand parameters.",
  },
  {
    code: "NEERNEETI",
    title: "Water Intelligence",
    route: "/app/water",
    image: "/images/landing/module-neerneeti.jpg",
    alt: "Clean agricultural irrigation channel watering green crop rows",
    status: "Live",
    description:
      "OR-Tools water allocation, Tail-End Shield, Lifeline Rule, Water Clock, Sabha voting and SHA-256 FairShare ledger.",
  },
  {
    code: "RITU",
    title: "Climate Intelligence",
    route: "/app/climate",
    image: "/images/landing/module-ritu.jpg",
    alt: "Monsoon clouds and sunlight over green Indian agricultural fields",
    status: "In Development",
    description:
      "Weather context, rainfall patterns, climate risk awareness and seasonal irrigation planning advisories.",
  },
  {
    code: "SAHAY",
    title: "Farmer Assistance",
    route: "/app/services",
    image: "/images/landing/intro-farmer-field.jpg",
    alt: "Indian farmer using a mobile phone in a green field",
    status: "Live",
    description:
      "Citizen voice queries, farmer passbook reports, agricultural guidance and regional Kannada language support.",
  },
];

const WHY_CARDS = [
  {
    icon: MapPin,
    title: "Connected Land Intelligence",
    body: "Connect farmer profiles, land documents and mapped agricultural parcels in one verifiable record (Bhoomi).",
  },
  {
    icon: Layers,
    title: "Farmer-Centred Decisions",
    body: "Bring together soil tests, field observations and farmer-confirmed conditions without guesswork (Mrida).",
  },
  {
    icon: Droplets,
    title: "Explainable Water Allocation",
    body: "Generate transparent irrigation schedules for farmers sharing limited borewell or canal water (NeerNeeti).",
  },
  {
    icon: Sprout,
    title: "Integrated Crop and Soil Information",
    body: "Track crops, growth stages and agricultural water requirements across the season (Fasal).",
  },
  {
    icon: CloudRain,
    title: "Climate-Aware Planning",
    body: "Use rainfall and weather context to support timely farm and irrigation decisions (Ritu).",
  },
  {
    icon: Headphones,
    title: "Transparent and Traceable Records",
    body: "Access agricultural information, verification passbooks, voice queries and multilingual support (Sahay).",
  },
];

const TRUST_ITEMS = [
  { icon: FileCheck2, label: "Digital Land Identity" },
  { icon: Compass, label: "GIS Intelligence" },
  { icon: Layers, label: "Soil Insights" },
  { icon: Sprout, label: "Crop Intelligence" },
  { icon: Droplets, label: "Water Optimisation" },
  { icon: CloudRain, label: "Climate Awareness" },
];

const INNOVATION_CARDS = [
  {
    title: "Digital Land Mapping",
    description: "GIS-based field representation, cadastral overlays and parcel boundary intelligence.",
    image: "/images/landing/module-bhoomi.jpg",
    alt: "Digital agricultural parcel boundary mapping",
  },
  {
    title: "Smart Irrigation",
    description: "Optimisation-based water scheduling and fairness-aware allocation with NeerNeeti.",
    image: "/images/landing/module-neerneeti.jpg",
    alt: "Fair irrigation channel distribution across farm plots",
  },
  {
    title: "Soil and Crop Intelligence",
    description: "Structured soil observations, crop growth stages and farmer-confirmed field notes.",
    image: "/images/landing/module-mrida.jpg",
    alt: "Soil and crop inspection in the field",
  },
  {
    title: "Climate Intelligence",
    description: "Weather, rainfall context and climate-aware agricultural planning advisories.",
    image: "/images/landing/module-ritu.jpg",
    alt: "Monsoon weather clouds over green farmland",
  },
];

const ILLUSTRATIVE_SCENARIOS = [
  {
    tag: "Illustrative Scenario · Land Records",
    title: "Understanding land records more easily",
    quote:
      "A farmer uploads a regional RTC or mutation extract and reviews verified survey numbers, boundaries and digital farm identity in one place.",
  },
  {
    tag: "Illustrative Scenario · Shared Water",
    title: "Getting transparent shared-water schedules",
    quote:
      "Six farmers sharing a community borewell view exact irrigation hours, Water Clock turns and fairness reasons before approving in Sabha Mode.",
  },
  {
    tag: "Illustrative Scenario · Soil & Crops",
    title: "Keeping soil and crop information organised",
    quote:
      "Field observations, soil texture notes and crop growth stages stay linked to the same verified parcel across seasons.",
  },
  {
    tag: "Illustrative Scenario · Regional Access",
    title: "Accessing agricultural information in Kannada",
    quote:
      "Farmers check verification status, water passbooks and voice land queries in Kannada and regional Indian languages.",
  },
  {
    tag: "Illustrative Scenario · Parcel Clarity",
    title: "Reviewing boundaries before seasonal planning",
    quote:
      "Surveyors and officers cross-check extracted areas against GIS parcel geometry to resolve mismatches early.",
  },
  {
    tag: "Illustrative Scenario · Audit Trust",
    title: "Verifiable passbook & decision history",
    quote:
      "Every land verification and water-allocation decision is recorded with a tamper-evident SHA-256 digest.",
  },
];

export default function LandingPage({ onNavigate, user }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToSection = (id) => {
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleOpenRoute = (path) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <div className="min-h-screen bg-white text-[#16241F] font-sans overflow-x-hidden selection:bg-[#1E5631] selection:text-white">
      {/* SECTION 1 — STICKY NAVIGATION BAR */}
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-white/95 backdrop-blur-md border-b border-[#E6ECE8] shadow-xs"
            : "bg-gradient-to-b from-[#0E1E15]/80 to-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
          {/* Left: Brand */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("home");
            }}
            className="flex items-center gap-2.5 shrink-0 focus:outline-none"
          >
            <div className="w-9 h-9 rounded-xl bg-white p-1 border border-black/10 shadow-xs flex items-center justify-center">
              <img
                src="/logo-transparent.png"
                alt="Vasudha Mithra logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="leading-tight">
              <span
                className={`block font-serif font-bold text-base sm:text-lg tracking-tight ${
                  scrolled ? "text-[#16241F]" : "text-white"
                }`}
              >
                VASUDHA MITHRA
              </span>
              <span
                className={`block text-[11px] font-medium ${
                  scrolled ? "text-[#2E6F40]" : "text-emerald-200"
                }`}
              >
                ವಸುಧಾ ಮಿತ್ರ
              </span>
            </div>
          </a>

          {/* Center Nav (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className={`hidden lg:flex items-center gap-7 text-sm font-medium ${
              scrolled ? "text-[#2A3D34]" : "text-white/90"
            }`}
          >
            {[
              ["Home", "home"],
              ["Platform", "platform"],
              ["Solutions", "solutions"],
              ["Our Impact", "impact"],
              ["About", "about"],
              ["Contact", "contact"],
            ].map(([label, id]) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(id);
                }}
                className={`transition-colors ${
                  scrolled ? "hover:text-[#1E5631]" : "hover:text-emerald-200"
                }`}
              >
                {label}
              </a>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => handleOpenRoute("/app")}
                className="px-5 py-2.5 rounded-full bg-[#1E5631] hover:bg-[#164024] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                Open Dashboard <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleOpenRoute("/login")}
                  className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                    scrolled
                      ? "text-[#16241F] hover:bg-[#EEF4F0]"
                      : "text-white hover:bg-white/15"
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenRoute("/register")}
                  className="px-5 py-2.5 rounded-full bg-[#1E5631] hover:bg-[#164024] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  Get Started <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMobileOpen((prev) => !prev)}
            className={`lg:hidden p-2 rounded-lg transition-colors cursor-pointer ${
              scrolled ? "text-[#16241F] hover:bg-black/5" : "text-white hover:bg-white/15"
            }`}
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden bg-white border-b border-[#E6ECE8] px-4 py-5 space-y-4 shadow-lg">
            <div className="grid grid-cols-2 gap-2 text-sm font-medium text-[#16241F]">
              {[
                ["Home", "home"],
                ["Platform", "platform"],
                ["Solutions", "solutions"],
                ["Our Impact", "impact"],
                ["About", "about"],
                ["Contact", "contact"],
              ].map(([label, id]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => scrollToSection(id)}
                  className="text-left px-3 py-2 rounded-lg hover:bg-[#EEF4F0] cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[#E6ECE8]">
              <button
                type="button"
                onClick={() => handleOpenRoute("/login")}
                className="flex-1 px-4 py-2.5 rounded-full border border-[#1E5631] text-[#1E5631] text-sm font-semibold cursor-pointer"
              >
                {user ? "Open Dashboard" : "Login"}
              </button>
              <button
                type="button"
                onClick={() => handleOpenRoute(user ? "/app" : "/register")}
                className="flex-1 px-4 py-2.5 rounded-full bg-[#1E5631] text-white text-sm font-semibold cursor-pointer"
              >
                {user ? "Go to Workspace" : "Get Started"}
              </button>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* SECTION 2 — FULL-WIDTH HERO */}
        <section
          id="home"
          className="relative min-h-[640px] lg:min-h-[760px] flex items-end pt-28 pb-14 sm:pb-20 px-4 sm:px-6 lg:px-8 overflow-hidden"
        >
          <img
            src="/images/landing/hero-tractor.jpg"
            alt="Indian agricultural landscape with tractor working across green crop rows"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0D1C14]/92 via-[#0D1C14]/55 to-[#0D1C14]/45"
            aria-hidden="true"
          />

          {/* Large Background Brand Typography */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-0 top-24 sm:top-28 flex justify-center overflow-hidden"
          >
            <span className="font-serif font-extrabold tracking-[0.06em] text-[13vw] sm:text-[10.5vw] lg:text-[9.5rem] leading-none text-white/15 whitespace-nowrap">
              VASUDHA MITHRA
            </span>
          </div>

          <div className="relative z-10 max-w-7xl mx-auto w-full">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 text-emerald-100 text-xs font-semibold tracking-wide uppercase mb-5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                  ವಸುಧಾ ಮಿತ್ರ · Your Land. Your Farm. Your Future.
                </div>
                <h1 className="font-serif font-bold text-3xl sm:text-5xl lg:text-[3.5rem] text-white leading-[1.08] tracking-tight">
                  Smarter Agriculture.
                  <br />
                  Stronger Farmers.
                  <br />A Sustainable Future.
                </h1>
              </div>

              <div className="lg:col-span-5 space-y-6">
                <p className="text-base sm:text-lg text-emerald-50/90 leading-relaxed">
                  Connect your land, understand your farm, manage shared water resources and make
                  better agricultural decisions through one intelligent platform.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => scrollToSection("platform")}
                    className="px-6 py-3.5 rounded-full bg-white text-[#16241F] hover:bg-[#EEF4F0] text-sm font-semibold shadow-md transition-colors cursor-pointer inline-flex items-center gap-2"
                  >
                    Explore the Platform <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenRoute(user ? "/app" : "/register")}
                    className="px-6 py-3.5 rounded-full bg-[#2E6F40] hover:bg-[#245A33] text-white text-sm font-semibold border border-emerald-400/30 shadow-md transition-colors cursor-pointer"
                  >
                    {user ? "Open Dashboard" : "Get Started"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenRoute("/login")}
                    className="px-5 py-3.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-medium border border-white/25 backdrop-blur-xs transition-colors cursor-pointer"
                  >
                    Explore Demo
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs sm:text-sm text-emerald-100/90 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" /> Land intelligence
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" /> Soil and crop insights
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" /> Fair water management
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3 — INTRODUCTION */}
        <section id="about" className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-white">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <span className="inline-block text-xs font-semibold uppercase tracking-widest text-[#2E6F40]">
                Connected Agricultural Intelligence
              </span>
              <h2 className="font-serif font-bold text-3xl sm:text-4xl text-[#16241F] leading-tight">
                Empowering Farmers Through Connected Agricultural Intelligence
              </h2>
              <p className="text-base text-[#4A5D52] leading-relaxed">
                Vasudha Mithra brings together land records, farm information, soil observations,
                crop management, weather insights and transparent water allocation in one connected
                experience.
              </p>

              <ul className="space-y-3 text-sm sm:text-base text-[#24392E]">
                {[
                  "Understand your agricultural land.",
                  "Maintain a digital farm identity.",
                  "Monitor crops and soil conditions.",
                  "Make informed irrigation decisions.",
                  "Access agricultural information in regional languages.",
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-[#1E5631] shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => scrollToSection("solutions")}
                  className="px-6 py-3 rounded-full bg-[#16241F] hover:bg-[#1E5631] text-white text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2"
                >
                  Discover Vasudha Mithra <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-2 gap-4 sm:gap-5">
              <div className="rounded-3xl overflow-hidden shadow-md border border-[#E6ECE8] aspect-[4/5] bg-[#F2F6F3]">
                <img
                  src="/images/landing/intro-farmer-produce.jpg"
                  alt="Indian farmer inspecting fresh harvested agricultural produce"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="rounded-3xl overflow-hidden shadow-md border border-[#E6ECE8] aspect-[4/5] bg-[#F2F6F3] mt-6 sm:mt-10">
                <img
                  src="/images/landing/intro-farmer-field.jpg"
                  alt="Indian farmer standing in a green field using a smartphone"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4 — TRUST AND CAPABILITY STRIP */}
        <section className="py-6 px-4 sm:px-6 lg:px-8 bg-[#F4F8F5] border-y border-[#E2ECE5]">
          <div className="max-w-7xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {TRUST_ITEMS.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center justify-center sm:justify-start gap-2.5 py-2 px-3 rounded-xl"
              >
                <div className="w-8 h-8 rounded-full bg-[#E0EFE5] text-[#1E5631] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-[#16241F]">{label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 5 — IMPACT METRICS */}
        <section id="impact" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white">
          <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { value: "6", label: "Connected Intelligence Modules" },
              { value: "1", label: "Unified Farmer and Land Identity" },
              { value: "1", label: "Connected Agricultural Platform" },
              { value: "Offline-First", label: "Core Workflows" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-[#E6ECE8] bg-[#FAFDFB] p-6 sm:p-7 text-center flex flex-col justify-center"
              >
                <div className="font-serif font-bold text-3xl sm:text-4xl text-[#1E5631] tracking-tight">
                  {item.value}
                </div>
                <div className="w-10 h-0.5 bg-[#D4E4DA] mx-auto my-3" />
                <div className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[#4A5D52]">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 6 — WHY CHOOSE VASUDHA MITHRA? */}
        <section id="solutions" className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-white">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16">
              <h2 className="font-serif font-bold text-3xl sm:text-4xl text-[#16241F]">
                Why Choose Vasudha Mithra?
              </h2>
              <p className="mt-3 text-base text-[#4A5D52]">
                One connected architecture uniting land identity, soil insights, crop tracking,
                shared water governance and regional farmer services.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {WHY_CARDS.map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-[#E6ECE8] bg-white p-7 hover:border-[#1E5631]/40 hover:shadow-md transition-all duration-200 flex flex-col items-start"
                >
                  <div className="w-11 h-11 rounded-full bg-[#1E5631] text-white flex items-center justify-center mb-5 shadow-xs">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif font-bold text-lg text-[#16241F] mb-2">{title}</h3>
                  <p className="text-sm text-[#4A5D52] leading-relaxed">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 7 — SIX INTELLIGENCE MODULES */}
        <section id="platform" className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#EDF5EF]">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16">
              <span className="inline-block text-xs font-semibold uppercase tracking-widest text-[#1E5631] mb-2">
                Integrated Platform Architecture
              </span>
              <h2 className="font-serif font-bold text-3xl sm:text-4xl text-[#16241F]">
                One Platform. Six Agricultural Intelligence Modules.
              </h2>
              <p className="mt-3 text-base text-[#4A5D52]">
                Every module contributes to a connected understanding of the farmer, the land and
                the resources needed to cultivate it.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {MODULE_CARDS.map((mod) => (
                <article
                  key={mod.code}
                  className="rounded-3xl bg-white border border-[#DCE8DF] overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 flex flex-col"
                >
                  <div className="relative h-52 bg-[#E3EDE6] overflow-hidden">
                    <img
                      src={mod.image}
                      alt={mod.alt}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <span
                      className={`absolute top-3.5 right-3.5 px-3 py-1 rounded-full text-[11px] font-semibold shadow-xs ${
                        mod.status === "Live"
                          ? "bg-[#1E5631] text-white"
                          : "bg-amber-100 text-amber-900 border border-amber-300"
                      }`}
                    >
                      {mod.status}
                    </span>
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-bold tracking-widest uppercase text-[#2E6F40]">
                        {mod.code}
                      </div>
                      <h3 className="font-serif font-bold text-xl text-[#16241F] mt-1">
                        {mod.title}
                      </h3>
                      <p className="mt-2.5 text-sm text-[#4A5D52] leading-relaxed">
                        {mod.description}
                      </p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-[#EDF3EF]">
                      <button
                        type="button"
                        onClick={() => handleOpenRoute(mod.route)}
                        className="w-full py-2.5 px-4 rounded-full bg-[#16241F] hover:bg-[#1E5631] text-white text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                      >
                        Explore Module <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 8 — FARM JOURNEY / EXPLORE OUR FIELDS */}
        <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-white">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <h2 className="font-serif font-bold text-3xl sm:text-4xl text-[#16241F]">
                Understand Your Land. Make Better Farm Decisions.
              </h2>
            </div>
            <div className="rounded-3xl overflow-hidden shadow-md border border-[#E6ECE8] h-64 sm:h-80 lg:h-[420px] bg-[#E8F0EA]">
              <img
                src="/images/landing/aerial-fields.jpg"
                alt="Aerial perspective of green patchwork Indian agricultural fields"
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-10">
              <div>
                <h3 className="font-serif font-bold text-xl text-[#16241F] mb-2">
                  Explore Your Land
                </h3>
                <p className="text-sm text-[#4A5D52] leading-relaxed">
                  View parcel information, boundaries, area and land-document history.
                </p>
              </div>
              <div>
                <h3 className="font-serif font-bold text-xl text-[#16241F] mb-2">
                  Understand Your Farm
                </h3>
                <p className="text-sm text-[#4A5D52] leading-relaxed">
                  Bring soil observations, crop profiles and growth-stage information together.
                </p>
              </div>
              <div>
                <h3 className="font-serif font-bold text-xl text-[#16241F] mb-2">
                  Manage Shared Water
                </h3>
                <p className="text-sm text-[#4A5D52] leading-relaxed">
                  Generate transparent irrigation recommendations for farmers sharing limited water
                  resources.
                </p>
              </div>
            </div>

            <div className="text-center mt-10">
              <button
                type="button"
                onClick={() => handleOpenRoute(user ? "/app" : "/login")}
                className="px-7 py-3 rounded-full bg-[#16241F] hover:bg-[#1E5631] text-white text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                Explore the Platform <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 9 — POWERED BY AGRICULTURAL INNOVATION */}
        <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#FAFDFB] border-y border-[#E6ECE8]">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="font-serif font-bold text-3xl sm:text-4xl text-[#16241F]">
                Powered by Modern Agricultural Intelligence
              </h2>
              <p className="mt-3 text-base text-[#4A5D52]">
                Built around verifiable records, mathematical water fairness and practical field
                observations.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {INNOVATION_CARDS.map((card) => (
                <div
                  key={card.title}
                  className="rounded-2xl bg-white border border-[#E6ECE8] overflow-hidden shadow-xs hover:shadow-md transition-all"
                >
                  <div className="h-44 bg-[#E8F0EA] overflow-hidden">
                    <img
                      src={card.image}
                      alt={card.alt}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5">
                    <h3 className="font-serif font-bold text-lg text-[#16241F]">{card.title}</h3>
                    <p className="mt-2 text-sm text-[#4A5D52] leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 10 — ILLUSTRATIVE FARMER SCENARIOS */}
        <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-white">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <span className="inline-block text-xs font-semibold uppercase tracking-widest text-[#2E6F40] mb-2">
                Illustrative Farmer Scenarios
              </span>
              <h2 className="font-serif font-bold text-3xl sm:text-4xl text-[#16241F]">
                Designed Around Real Agricultural Challenges
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#4A5D52]">
                Representative workflows showing how farmers, surveyors and village groups use
                Vasudha Mithra together.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {ILLUSTRATIVE_SCENARIOS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#E6ECE8] bg-[#FAFDFB] p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#1E5631] bg-[#E8F3EC] px-2.5 py-1 rounded-full mb-3">
                      <BookOpen className="w-3.5 h-3.5" />
                      {item.tag}
                    </div>
                    <h3 className="font-serif font-bold text-lg text-[#16241F] mb-2">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#4A5D52] leading-relaxed">{item.quote}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 11 — FINAL CTA BANNER */}
        <section className="relative py-20 sm:py-28 px-4 sm:px-6 lg:px-8 overflow-hidden">
          <img
            src="/images/landing/cta-farmland.jpg"
            alt="Sunlit green Indian farmland with crop rows and distant hills"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#0E1E15]/88 via-[#0E1E15]/70 to-[#0E1E15]/45"
            aria-hidden="true"
          />
          <div className="relative z-10 max-w-7xl mx-auto">
            <div className="max-w-2xl">
              <h2 className="font-serif font-bold text-3xl sm:text-5xl text-white leading-tight">
                Better Decisions Begin With Better Farm Intelligence.
              </h2>
              <p className="mt-4 text-base sm:text-lg text-emerald-50/90 leading-relaxed">
                Bring your land, crops, soil and water information together with Vasudha Mithra.
              </p>
              <div className="mt-8 flex flex-wrap gap-3.5">
                <button
                  type="button"
                  onClick={() => handleOpenRoute(user ? "/app" : "/register")}
                  className="px-7 py-3.5 rounded-full bg-white text-[#16241F] hover:bg-[#EEF4F0] text-sm font-semibold shadow-md transition-colors cursor-pointer inline-flex items-center gap-2"
                >
                  {user ? "Open Dashboard" : "Get Started"} <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenRoute("/login")}
                  className="px-7 py-3.5 rounded-full bg-[#2E6F40] hover:bg-[#245A33] text-white text-sm font-semibold border border-emerald-300/30 shadow-md transition-colors cursor-pointer"
                >
                  Explore Platform
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* SECTION 12 — DARK FOOTER */}
      <footer id="contact" className="bg-[#0D1612] text-emerald-50 pt-16 pb-8 px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-10 pb-12 border-b border-white/10">
            {/* Brand Summary */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white p-1 flex items-center justify-center">
                  <img
                    src="/logo-transparent.png"
                    alt="Vasudha Mithra logo"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <div className="font-serif font-bold text-lg text-white">VASUDHA MITHRA</div>
                  <div className="text-xs text-emerald-300">ವಸುಧಾ ಮಿತ್ರ</div>
                </div>
              </div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Your Land. Your Farm. Your Future.
              </p>
              <p className="text-sm text-emerald-100/75 leading-relaxed max-w-sm">
                An integrated agricultural intelligence platform built to connect land information,
                farm insights and transparent resource management.
              </p>
            </div>

            {/* Platform */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
                Platform
              </h3>
              <ul className="space-y-2.5 text-sm text-emerald-100/75">
                {[
                  ["Bhoomi", "/app/land"],
                  ["Mrida", "/app/soil"],
                  ["Fasal", "/app/crops"],
                  ["NeerNeeti", "/app/water"],
                  ["Ritu", "/app/climate"],
                  ["Sahay", "/app/services"],
                ].map(([label, path]) => (
                  <li key={label}>
                    <button
                      type="button"
                      onClick={() => handleOpenRoute(path)}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Company */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
                Company
              </h3>
              <ul className="space-y-2.5 text-sm text-emerald-100/75">
                <li>
                  <a href="#about" onClick={(e) => { e.preventDefault(); scrollToSection("about"); }} className="hover:text-white">
                    About Us
                  </a>
                </li>
                <li>
                  <a href="#solutions" onClick={(e) => { e.preventDefault(); scrollToSection("solutions"); }} className="hover:text-white">
                    Our Mission
                  </a>
                </li>
                <li>
                  <span className="text-emerald-100/75">Team Halfwave</span>
                </li>
                <li>
                  <a href="#contact" className="hover:text-white">
                    Contact
                  </a>
                </li>
              </ul>
            </div>

            {/* Resources */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
                Resources
              </h3>
              <ul className="space-y-2.5 text-sm text-emerald-100/75">
                <li>
                  <button type="button" onClick={() => handleOpenRoute("/verify")} className="hover:text-white cursor-pointer">
                    Public Land Verify
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleOpenRoute("/ask")} className="hover:text-white cursor-pointer">
                    Citizen Voice Guide
                  </button>
                </li>
                <li>
                  <a href="#platform" onClick={(e) => { e.preventDefault(); scrollToSection("platform"); }} className="hover:text-white">
                    Farmer Guides
                  </a>
                </li>
                <li>
                  <span className="text-emerald-100/75">Privacy Policy</span>
                </li>
              </ul>
            </div>

            {/* Account */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
                Account
              </h3>
              <ul className="space-y-2.5 text-sm text-emerald-100/75">
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenRoute("/login")}
                    className="hover:text-white cursor-pointer"
                  >
                    Login
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenRoute("/register")}
                    className="hover:text-white cursor-pointer"
                  >
                    Register
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-emerald-100/60">
            <p>© {new Date().getFullYear()} Vasudha Mithra · ವಸುಧಾ ಮಿತ್ರ. Built by Team Halfwave.</p>
            <div className="flex items-center gap-5">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Privacy
              </span>
              <span>Terms</span>
            </div>
          </div>

          {/* Large Low-Opacity Wordmark */}
          <div
            aria-hidden="true"
            className="mt-8 select-none pointer-events-none text-center overflow-hidden"
          >
            <span className="font-serif font-extrabold tracking-[0.06em] text-[11vw] sm:text-[9vw] lg:text-[7.5rem] leading-none text-white/[0.06] whitespace-nowrap block">
              VASUDHA MITHRA
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
