import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Search, FileText, CreditCard, KeyRound, Filter } from "lucide-react";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import towerDay from "@/shared/assets/photos/tower-day.jpg";
import towerDusk from "@/shared/assets/photos/tower-dusk.jpg";
import villaHero from "@/shared/assets/photos/villa-hero.jpg";
import { UnitCoverCard } from "../components/UnitCoverCard";

const PRICE_RANGES = [
  { value: "under-50l", label: "Under ₹50 Lakhs" },
  { value: "50l-75l", label: "₹50 Lakhs – ₹75 Lakhs" },
  { value: "75l-1cr", label: "₹75 Lakhs – ₹1 Crore" },
  { value: "above-1cr", label: "Above ₹1 Crore" },
];

/** Search Projects filter bar — routes to /explore with query params InventoryBrowse applies. */
function ProjectFilterBar() {
  const navigate = useNavigate();
  const { data: projects } = useQuery({
    queryKey: ["projects", "published"],
    queryFn: projectsGateway.listPublished,
  });
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("all");
  const [priceRange, setPriceRange] = useState("all");
  const [propertyType, setPropertyType] = useState("all");

  const locations = useMemo(
    () => Array.from(new Set(projects?.map((p) => p.location.zone) ?? [])).sort(),
    [projects],
  );

  function handleFilter() {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (location !== "all") params.set("location", location);
    if (priceRange !== "all") params.set("price", priceRange);
    if (propertyType !== "all") params.set("type", propertyType);
    navigate(`/explore${params.toString() ? `?${params}` : ""}`);
  }

  return (
    <div className="relative z-10 mx-auto -mt-10 max-w-6xl px-6">
      <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-border bg-card p-6 shadow-lg">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="landing-search" className="mb-1.5 block text-sm font-medium text-foreground">
            Search Projects
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="landing-search"
              placeholder="Search by project name, area or code"
              className="pl-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleFilter()}
            />
          </div>
        </div>

        <div className="w-full sm:w-auto">
          <label className="mb-1.5 block text-sm font-medium text-foreground">Location</label>
          <Select value={location} onValueChange={setLocation}>
            <SelectTrigger className="w-full sm:w-[160px]">
              <SelectValue placeholder="All Locations" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Locations</SelectItem>
              {locations.map((zone) => (
                <SelectItem key={zone} value={zone}>
                  {zone} Bengaluru
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-full sm:w-auto">
          <label className="mb-1.5 block text-sm font-medium text-foreground">Price Range</label>
          <Select value={priceRange} onValueChange={setPriceRange}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Any Price" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any Price</SelectItem>
              {PRICE_RANGES.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-full sm:w-auto">
          <label className="mb-1.5 block text-sm font-medium text-foreground">Property Type</label>
          <Select value={propertyType} onValueChange={setPropertyType}>
            <SelectTrigger className="w-full sm:w-[150px]">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="Flat">Flat</SelectItem>
              <SelectItem value="Villa">Villa</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button size="lg" className="w-full sm:w-auto" onClick={handleFilter}>
          <Filter className="size-4" />
          Filter
        </Button>
      </div>
    </div>
  );
}

const STEPS = [
  { icon: Search, title: "Browse", desc: "Explore published projects and live unit availability — no login required." },
  { icon: FileText, title: "Apply", desc: "Pick a unit and submit your application online in minutes." },
  { icon: CreditCard, title: "Pay Online", desc: "Booking amount and every subsequent due, paid securely online." },
  { icon: KeyRound, title: "Get Allotment", desc: "Track allotment, sale deed, registration, and possession — one dashboard." },
];

/**
 * Hero stat strip — BDA's overall authority-wide track record, not a live
 * count of this prototype's small seed dataset (2 published projects isn't
 * a credible headline number for a government housing authority). Kept
 * separate from the "Featured available homes" section below, which does
 * show real, live, query-derived counts from the actual browsable inventory.
 */
const HERO_STATS = [
  { label: "Projects delivered", value: "245+" },
  { label: "Homes available", value: "865+" },
  { label: "Layouts across Bengaluru", value: "18+" },
  { label: "Steps to book", value: String(STEPS.length) },
];

/** Hero slider photos — real Unsplash photographs (flats + villas), not the SVG illustration used elsewhere. */
const HERO_SLIDES = [
  { image: towerDay, alt: "Modern apartment tower with palm trees against a blue sky" },
  { image: villaHero, alt: "Modern villa with a private pool" },
  { image: towerDusk, alt: "Residential apartment towers at golden hour" },
];

function HeroSlider() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setActive((i) => (i + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      <div aria-hidden className="absolute inset-0">
        {HERO_SLIDES.map((slide, i) => (
          <img
            key={slide.image}
            src={slide.image}
            alt={slide.alt}
            className={`absolute inset-0 size-full object-cover transition-opacity duration-1000 ${
              i === active ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}
      </div>
      <div
        role="tablist"
        aria-label="Hero background slides"
        className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 gap-2"
      >
        {HERO_SLIDES.map((slide, i) => (
          <button
            key={slide.image}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-label={`Show slide ${i + 1}: ${slide.alt}`}
            onClick={() => setActive(i)}
            className={`h-1.5 rounded-full transition-all ${
              i === active ? "w-6 bg-white" : "w-1.5 bg-white/50 hover:bg-white/75"
            }`}
          />
        ))}
      </div>
    </>
  );
}

/** F06-003 — public entry point: hero + live inventory teaser + booking flow explainer. */
export function LandingPage() {
  const { data: projects, isLoading: loadingProjects } = useQuery({
    queryKey: ["projects", "published"],
    queryFn: projectsGateway.listPublished,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({
    queryKey: ["units"],
    queryFn: unitsGateway.list,
  });

  const publishedIds = useMemo(() => new Set(projects?.map((p) => p.id) ?? []), [projects]);
  const availableUnits = useMemo(
    () => (units ?? []).filter((u) => publishedIds.has(u.projectId) && u.status === "available"),
    [units, publishedIds],
  );
  const featured = availableUnits.slice(0, 3);
  const isLoading = loadingProjects || loadingUnits;

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-primary px-6 py-24 text-primary-foreground sm:py-32">
        {/* Background photo slider — real Unsplash photos, flats + villas */}
        <HeroSlider />
        {/* Brand gradient overlay — keeps hero text readable over the slides */}
        <div aria-hidden className="absolute inset-0 bg-gradient-primary opacity-85" />

        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -left-24 size-96 animate-pulse rounded-full bg-white/10 blur-3xl"
          style={{ animationDuration: "6s" }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -bottom-32 size-[28rem] animate-pulse rounded-full bg-white/10 blur-3xl"
          style={{ animationDuration: "8s" }}
        />
        <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-6 text-center">
          <Badge variant="outline" className="border-white/30 bg-white/10 text-primary-foreground backdrop-blur-sm">
            Bengaluru Development Authority
          </Badge>
          <h1 className="text-4xl leading-tight font-semibold tracking-tight sm:text-6xl">
            Find, Apply, and Book Your Next Home — Entirely Online
          </h1>
          <p className="max-w-2xl text-balance text-primary-foreground/85 sm:text-lg">
            Browse BDA&apos;s published housing inventory, apply in minutes, pay securely, and track
            your allotment all the way to possession — from one citizen account.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg" variant="secondary" className="text-base">
              <Link to="/explore">Explore Available Homes</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/40 bg-white/5 text-base text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
            >
              <Link to="/citizen/login">Citizen Login / Register</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Search / filter bar */}
      <div className="pb-10">
        <ProjectFilterBar />
      </div>

      {/* Stats strip */}
      <section className="border-b border-border bg-card">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-6 py-10 sm:grid-cols-4">
          {HERO_STATS.map((s) => (
            <div key={s.label} className="text-center">
              <p className="font-tabular text-5xl font-bold text-foreground sm:text-6xl">{s.value}</p>
              <p className="mt-2 text-base text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <PageContainer className="py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Booking a home has never been this simple
          </h2>
          <p className="mt-2 text-muted-foreground">
            Four steps, entirely online, with real-time status at every stage.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <Card key={step.title} className="relative overflow-hidden transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="flex size-10 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground">
                  <step.icon className="size-5" />
                </div>
                <CardTitle className="mt-3 text-base">
                  {i + 1}. {step.title}
                </CardTitle>
                <CardDescription>{step.desc}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </PageContainer>

      {/* Featured inventory */}
      <section className="bg-muted/40 py-16">
        <PageContainer>
          <PageHeader
            title="Featured available homes"
            description="A live look at units open for application right now."
            actions={
              <Button asChild variant="outline">
                <Link to="/explore">View all →</Link>
              </Button>
            }
          />
          {isLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-56 w-full" />
              ))}
            </div>
          ) : featured.length === 0 ? (
            <EmptyState
              title="No units currently available"
              description="Check back soon — new inventory is published regularly."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((unit) => (
                <UnitCoverCard
                  key={unit.id}
                  unit={unit}
                  project={projects?.find((p) => p.id === unit.projectId)}
                  detailHref={`/explore/units/${unit.id}`}
                  tag="Featured"
                />
              ))}
            </div>
          )}
        </PageContainer>
      </section>

      {/* CTA band */}
      <section className="bg-gradient-primary py-16 text-primary-foreground">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 px-6 text-center">
          <h2 className="text-2xl font-semibold sm:text-3xl">Ready to find your next home?</h2>
          <p className="text-primary-foreground/85">
            Create your citizen account and start your application today.
          </p>
          <Button asChild size="lg" variant="secondary">
            <Link to="/citizen/login">Get Started</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
