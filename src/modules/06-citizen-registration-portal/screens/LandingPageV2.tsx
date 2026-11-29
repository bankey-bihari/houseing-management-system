import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  CheckCircle2,
  FileSearch,
  FileText,
  Filter,
  Home as HomeIcon,
  MapPin,
  Search,
  Star,
} from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import towerDay from "@/shared/assets/photos/tower-day.jpg";
import villaCluster from "@/shared/assets/photos/villa-cluster.jpg";
import towerDusk from "@/shared/assets/photos/tower-dusk.jpg";
import villaHero from "@/shared/assets/photos/villa-hero.jpg";
import bdaLogo from "@/shared/assets/leaders/bda-logo.jpg";
import cmPhoto from "@/shared/assets/leaders/cm-dk-shivakumar.jpg";
import dcmPhoto from "@/shared/assets/leaders/dcm-g-parameshwara.jpg";
import chairmanPhoto from "@/shared/assets/leaders/chairman-na-haris.jpg";

/**
 * Landing Page v2 — client-showcase alternate design at /v2 (see LandingPage.tsx
 * for the live v1 at "/"). Header/nav/footer are self-contained here rather than
 * PublicLayout's, since this layout replaces that chrome entirely.
 */

const LEADERS = [
  {
    photo: cmPhoto,
    name: "Shri D. K. Shivakumar",
    title: "Hon'ble Chief Minister",
    org: "Government of Karnataka",
  },
  {
    photo: dcmPhoto,
    name: "Shri Dr. G. Parameshwara",
    title: "Hon'ble Deputy Chief Minister",
    org: "Government of Karnataka",
  },
];

const CHAIRMAN = { photo: chairmanPhoto, name: "Shri N. A. Haris", title: "Hon'ble MLA and Chairman, BDA" };

const NAV_LINKS = [
  { label: "Home", href: "/v2" },
  { label: "About Us", href: "#about" },
  { label: "Flat & Villa", href: "/explore" },
  { label: "How To Buy", href: "#how-to-buy" },
  { label: "FAQs", href: "#faqs" },
  { label: "Circulars", href: "#circulars" },
  { label: "Grievance", href: "#grievance" },
  { label: "Contact Us", href: "#contact" },
  { label: "Login", href: "/citizen/login" },
];

const PROJECTS = [
  { name: "Nagarabhavi Layout", area: "West Bangalore", price: "₹45 Lakhs", image: towerDay },
  { name: "Kengeri Villas", area: "South Bangalore", price: "₹65 Lakhs", image: villaCluster },
  { name: "Yelahanka Homes", area: "North Bangalore", price: "₹38 Lakhs", image: towerDusk },
];

const HEADLINE_STATS = [
  { value: "250+", label: "Projects Delivered" },
  { value: "45", label: "Ongoing Projects" },
  { value: "5,200", label: "Flats Available" },
  { value: "50K+", label: "Happy Residents" },
];

const SERVICE_TILES = [
  { icon: FileText, value: "2,847", label: "Track Application", desc: "Check your application status" },
  { icon: CheckCircle2, value: "98%", label: "Check Eligibility", desc: "Verify your qualification" },
  { icon: FileText, value: "1,847", label: "Track project", desc: "Check your application status" },
  { icon: Building2, value: "23", label: "Live Projects", desc: "Active housing schemes" },
];

const TESTIMONIALS = [
  {
    initials: "PS",
    name: "Priya Sharma",
    role: "Software Engineer",
    quote:
      "The entire process was transparent and hassle-free. BDA's online portal made it so easy to track my application. I'm now a proud owner of a 2BHK flat in Nagarabhavi!",
  },
  {
    initials: "RK",
    name: "Rajesh Kumar",
    role: "Business Owner",
    quote:
      "BDA's commitment to quality and timely delivery is commendable. The Kengeri Villas project exceeded our expectations. Great infrastructure and amenities!",
  },
  {
    initials: "AR",
    name: "Anjali Reddy",
    role: "Teacher",
    quote:
      "As a first-time homebuyer, I was nervous about the process. BDA's customer support team guided me at every step. Highly recommend for affordable housing!",
  },
];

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
          <label htmlFor="v2-search" className="mb-1.5 block text-sm font-medium text-foreground">
            Search Projects
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="v2-search"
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

        <Button
          size="lg"
          className="w-full border-none bg-gradient-primary text-primary-foreground hover:opacity-90 sm:w-auto"
          onClick={handleFilter}
        >
          <Filter className="size-4" />
          Filter
        </Button>
      </div>
    </div>
  );
}

function LeaderAvatar({ photo, name, size = "size-16" }: { photo: string; name: string; size?: string }) {
  return (
    <img
      src={photo}
      alt={name}
      className={`${size} shrink-0 rounded-full object-cover ring-2 ring-border`}
    />
  );
}

export function LandingPageV2() {
  return (
    <div className="flex min-h-svh flex-col" data-shell="public-v2">
      {/* Government header band */}
      <div className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-6xl flex-nowrap items-center justify-between gap-3 px-6 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {LEADERS.map((leader) => (
              <div key={leader.name} className="flex min-w-0 items-center gap-1.5 text-left">
                <LeaderAvatar photo={leader.photo} name={leader.name} size="size-9" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">{leader.name}</p>
                  <p className="truncate text-[10px] text-muted-foreground">{leader.title}</p>
                </div>
              </div>
            ))}
          </div>

          <Link to="/v2" className="flex shrink-0 items-center gap-2">
            <img src={bdaLogo} alt="Bangalore Development Authority" className="size-9 shrink-0 object-contain" />
            <span>
              <span className="block text-sm font-bold tracking-tight whitespace-nowrap text-foreground">
                Bangalore Development Authority
              </span>
              <span className="block text-[10px] text-muted-foreground">Government of Karnataka</span>
            </span>
          </Link>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 text-left">
            <LeaderAvatar photo={CHAIRMAN.photo} name={CHAIRMAN.name} size="size-9" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">{CHAIRMAN.name}</p>
              <p className="truncate text-[10px] text-muted-foreground">{CHAIRMAN.title}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Nav bar */}
      <nav className="bg-foreground text-background">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-3">
          <div className="flex flex-wrap items-center gap-6 text-sm font-medium tracking-wide uppercase">
            {NAV_LINKS.map((link) => (
              <Link key={link.label} to={link.href} className="transition-colors hover:text-primary-300">
                {link.label}
              </Link>
            ))}
          </div>
          <Button asChild size="sm" variant="secondary" className="rounded-full px-5">
            <Link to="/explore">Book Now</Link>
          </Button>
        </div>
      </nav>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-primary px-6 py-24 text-primary-foreground sm:py-32">
          <img
            src={towerDusk}
            alt=""
            aria-hidden
            className="absolute inset-0 size-full object-cover"
          />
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

        {/* Explore Our Latest Projects */}
        <section className="px-6 py-20">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Explore Our Latest Projects
            </h2>
            <p className="mt-2 text-muted-foreground">Premium residential spaces designed for modern living</p>
          </div>
          <div className="mx-auto mt-12 grid max-w-6xl grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {PROJECTS.map((project) => (
              <Card key={project.name} className="overflow-hidden py-0">
                <div className="relative">
                  <img src={project.image} alt={project.name} className="h-56 w-full object-cover" />
                  <Badge className="absolute top-3 right-3 bg-secondary text-secondary-foreground">
                    Now Open for Booking
                  </Badge>
                </div>
                <CardContent className="flex flex-col gap-3 pb-6">
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">{project.name}</h3>
                    <p className="flex items-center gap-1 text-sm text-muted-foreground">
                      <MapPin className="size-3.5" /> {project.area}
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">Starting from</p>
                      <p className="text-xl font-bold text-primary">{project.price}</p>
                    </div>
                    <Button asChild>
                      <Link to="/explore">View Details</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Projects Insights & Details */}
        <section id="about" className="bg-muted/40 px-6 py-20">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Projects Insights & Details
            </h2>
            <p className="mt-2 text-muted-foreground">Premium urban infrastructure to the citizens of Karnataka</p>
          </div>

          <div className="mx-auto mt-12 grid max-w-6xl grid-cols-1 items-center gap-10 lg:grid-cols-2">
            <div>
              <h3 className="text-2xl font-bold text-foreground">Building Bengaluru&apos;s Future, Together</h3>
              <p className="mt-4 text-muted-foreground">
                The Bangalore Development Authority (BDA) is committed to providing quality housing and urban
                infrastructure to the citizens of Karnataka. With decades of experience in planned urban
                development, we ensure transparency, affordability, and citizen-centric services in every project
                we undertake.
              </p>
              <Link to="#about" className="mt-4 inline-flex items-center gap-1 font-medium text-primary hover:underline">
                Learn More About BDA →
              </Link>
            </div>

            <div className="relative mx-auto w-full">
              <img
                src={villaHero}
                alt="Aerial view of Bengaluru development"
                className="h-[420px] w-full rounded-xl object-cover"
              />
              <div className="absolute inset-x-4 -bottom-8 grid grid-cols-2 gap-3 sm:inset-x-8">
                {HEADLINE_STATS.map((stat) => (
                  <div key={stat.label} className="rounded-lg border border-border bg-card px-4 py-3 shadow-sm">
                    <p className="text-2xl font-bold text-primary">{stat.value}</p>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mx-auto mt-20 grid max-w-6xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICE_TILES.map((tile) => (
              <Card key={tile.label}>
                <CardContent className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-gradient-primary text-primary-foreground">
                    <tile.icon className="size-4" />
                  </span>
                  <div>
                    <p className="font-tabular text-xl font-bold text-foreground">{tile.value}</p>
                    <p className="text-sm font-medium text-foreground">{tile.label}</p>
                    <p className="text-xs text-muted-foreground">{tile.desc}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Testimonials */}
        <section className="px-6 py-20">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Trusted by Thousands of Homebuyers
            </h2>
            <p className="mt-2 text-muted-foreground">Real stories from real citizens who found their dream homes with BDA</p>
          </div>
          <div className="mx-auto mt-12 grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <Card key={t.name}>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden
                      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-primary text-sm font-semibold text-primary-foreground"
                    >
                      {t.initials}
                    </span>
                    <div>
                      <p className="font-semibold text-foreground">{t.name}</p>
                      <p className="text-xs text-muted-foreground">{t.role}</p>
                    </div>
                  </div>
                  <div aria-hidden className="flex gap-0.5 text-secondary">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="size-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground">&ldquo;{t.quote}&rdquo;</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* CTA band */}
        <section className="bg-gradient-primary px-6 py-16 text-primary-foreground">
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 text-center">
            <h2 className="text-2xl font-semibold sm:text-3xl">Ready to find your next home?</h2>
            <p className="text-primary-foreground/85">Create your citizen account and start your application today.</p>
            <Button asChild size="lg" variant="secondary">
              <Link to="/citizen/login">Get Started</Link>
            </Button>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-foreground text-background">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 font-semibold">
              <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-primary text-primary-foreground">
                <HomeIcon className="size-4" />
              </span>
              Bangalore Development Authority
            </div>
            <p className="mt-3 text-sm text-background/70">
              Providing quality housing and urban infrastructure to the citizens of Karnataka.
            </p>
          </div>
          <div>
            <p className="font-semibold">Quick Links</p>
            <ul className="mt-3 flex flex-col gap-2 text-sm text-background/70">
              <li><Link to="#about" className="hover:text-background hover:underline">About Us</Link></li>
              <li><Link to="/explore" className="hover:text-background hover:underline">Flat & Villa</Link></li>
              <li><Link to="#how-to-buy" className="hover:text-background hover:underline">How To Buy</Link></li>
              <li><Link to="#faqs" className="hover:text-background hover:underline">FAQs</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold">Support</p>
            <ul className="mt-3 flex flex-col gap-2 text-sm text-background/70">
              <li><Link to="#circulars" className="hover:text-background hover:underline">Circulars</Link></li>
              <li><Link to="#grievance" className="hover:text-background hover:underline">Grievance</Link></li>
              <li><Link to="#contact" className="hover:text-background hover:underline">Contact Us</Link></li>
              <li><Link to="/citizen/login" className="hover:text-background hover:underline">Citizen Login</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold">Explore</p>
            <ul className="mt-3 flex flex-col gap-2 text-sm text-background/70">
              <li><Link to="/" className="hover:text-background hover:underline">Landing v1 →</Link></li>
              <li className="flex items-center gap-1"><FileSearch className="size-3.5" /> Track Application</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-background/10 px-6 py-4 text-center text-xs text-background/60">
          © Bengaluru Development Authority — Housing Management System (prototype).
        </div>
      </footer>
    </div>
  );
}
