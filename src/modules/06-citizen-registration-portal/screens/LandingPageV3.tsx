import { Link } from "react-router-dom";
import {
  BedDouble,
  Bookmark,
  ChevronDown,
  Compass,
  Filter,
  Globe,
  HelpCircle,
  Home as HomeIcon,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Share2,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import towerDay from "@/shared/assets/photos/tower-day.jpg";
import towerDusk from "@/shared/assets/photos/tower-dusk.jpg";
import villaHero from "@/shared/assets/photos/villa-hero.jpg";
import villaCluster from "@/shared/assets/photos/villa-cluster.jpg";
import interiorLivingFlat from "@/shared/assets/photos/interior-living-flat.jpg";
import cmPhoto from "@/shared/assets/leaders/cm-dk-shivakumar.jpg";
import dcmPhoto from "@/shared/assets/leaders/dcm-g-parameshwara.jpg";

/**
 * Landing Page v3 — implements the Figma "Home 2" listing-page design
 * (node 41:200, file DnJV7VZIXaiUlcyGywhPzU) at /v3, alongside v1 ("/") and
 * v2 ("/v2"). Self-contained header/nav/footer, like v2. Figma's raw hex
 * (#1e40af blue / #f59e0b amber / #10b981 green) are mapped onto this
 * project's existing semantic token ramp instead of hardcoded — primary-800/
 * -900 for the blues, badge-approve for the amber CTAs (its 500 step is
 * literally #f59e0b), secondary for the green "Available" tags. Leader
 * photos use the same real assets as v2; generic UI glyphs (bed/compass/
 * bookmark/social) are still lucide-react icon placeholders standing in
 * for the Figma file's unexported icon assets.
 */

const LEADERS = [
  { photo: cmPhoto, name: "Shri D. K. Shivakumar", title: "Hon'ble Chief Minister of Karnataka" },
  { photo: dcmPhoto, name: "Shri Dr. G. Parameshwara", title: "Hon'ble Deputy Chief Minister, GoK" },
];

const NAV_LINKS = [
  { label: "Home", href: "/v3" },
  { label: "Projects", href: "#all-projects" },
  { label: "FAQ", href: "#faqs" },
  { label: "Contact", href: "#contact" },
];

type CardTag = { label: string; tone: "amber" | "secondary" };

const FEATURED_PROJECTS: {
  name: string;
  area: string;
  price: string;
  tags: [string, string];
  image: string;
  topTags: [CardTag, CardTag];
}[] = [
  {
    name: "BDA Paradise Heights",
    area: "Electronic City, Phase 2",
    price: "₹45L - ₹78L",
    tags: ["2-3 BHK", "North-facing"],
    image: towerDay,
    topTags: [{ label: "Featured", tone: "amber" }, { label: "Available", tone: "secondary" }],
  },
  {
    name: "BDA Royal Villas",
    area: "Whitefield Extension",
    price: "₹1.2Cr - ₹2.5Cr",
    tags: ["3-4 BHK Villa", "Garden"],
    image: villaHero,
    topTags: [{ label: "New Launch", tone: "amber" }, { label: "Limited", tone: "secondary" }],
  },
  {
    name: "BDA Green Meadows",
    area: "Banashankari, Stage 6",
    price: "₹32L - ₹55L",
    tags: ["2-3 BHK", "Parking"],
    image: villaCluster,
    topTags: [{ label: "Best Seller", tone: "amber" }, { label: "Available", tone: "secondary" }],
  },
];

const ALL_PROJECTS: {
  name: string;
  area: string;
  price: string;
  tags: [string, string];
  image: string;
  status: "Available" | "Limited" | "Sold Out";
}[] = [
  { name: "BDA Sunrise Apartments", area: "JP Nagar, Phase 7", price: "₹38L - ₹62L", tags: ["2-3 BHK", "East-facing"], image: towerDusk, status: "Available" },
  { name: "BDA Elite Villas", area: "Sarjapur Road", price: "₹1.8Cr - ₹3.2Cr", tags: ["4 BHK Villa", "Garden"], image: villaHero, status: "Limited" },
  { name: "BDA Budget Homes", area: "Yelahanka New Town", price: "₹25L - ₹42L", tags: ["1-2 BHK", "Metro nearby"], image: interiorLivingFlat, status: "Sold Out" },
  { name: "BDA Premium Heights", area: "Koramangala", price: "₹85L - ₹1.5Cr", tags: ["3-4 BHK", "Pool & Gym"], image: towerDay, status: "Available" },
];

const STATUS_BADGE: Record<string, string> = {
  Available: "bg-secondary text-secondary-foreground",
  Limited: "bg-badge-approve text-badge-approve-foreground",
  "Sold Out": "bg-muted-foreground text-background",
};

function LeaderAvatar({ photo, name }: { photo: string; name: string }) {
  return (
    <img
      src={photo}
      alt={name}
      className="size-[60px] shrink-0 rounded-full border-2 border-white/60 object-cover"
    />
  );
}

export function LandingPageV3() {
  return (
    <div className="flex min-h-svh flex-col" data-shell="public-v3">
      {/* Header */}
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-8">
          <Link to="/v3" className="flex items-center gap-2 font-bold tracking-tight text-foreground">
            <span className="flex size-9 items-center justify-center rounded-full bg-primary-800 text-primary-foreground">
              <HomeIcon className="size-4" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm">Bangalore Development Authority</span>
              <span className="block text-xs font-normal text-muted-foreground">Urban Development Department</span>
            </span>
          </Link>

          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
          >
            <HomeIcon className="size-5" />
          </span>

          <nav className="flex items-center gap-8">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                to={link.href}
                className="text-base font-medium text-foreground/80 hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
            <Button asChild size="sm" className="bg-primary-800 hover:bg-primary-800/90">
              <Link to="/citizen/login">Login</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section
          className="relative overflow-hidden px-8 py-20"
          style={{ backgroundImage: "linear-gradient(157deg, var(--color-primary-900) 0%, var(--color-primary-700) 71%)" }}
        >
          <img
            aria-hidden
            src={towerDay}
            alt=""
            className="absolute inset-0 size-full object-cover opacity-30"
          />
          <div className="relative mx-auto max-w-6xl">
            <div className="mb-16 flex flex-wrap items-center justify-between gap-6">
              {LEADERS.map((leader) => (
                <div key={leader.name} className="flex items-center gap-3">
                  <LeaderAvatar photo={leader.photo} name={leader.name} />
                  <div>
                    <p className="text-sm font-bold tracking-wide text-white uppercase">{leader.name}</p>
                    <div className="my-1 h-px w-full bg-white/40" />
                    <p className="text-[11px] text-white/80">{leader.title}</p>
                  </div>
                </div>
              ))}
            </div>

            <h1 className="max-w-2xl text-5xl leading-tight font-bold text-white">
              Find Your Dream Flat/Villa with BDA
            </h1>
            <p className="mt-6 max-w-2xl text-xl text-white/90">
              Discover premium residential properties from Bangalore Development Authority. Quality
              homes, transparent pricing, trusted process.
            </p>
            <Button asChild size="lg" className="mt-8 bg-badge-approve text-badge-approve-foreground hover:bg-badge-approve/90">
              <Link to="/citizen/login">Login to Book</Link>
            </Button>
          </div>
        </section>

        {/* Search / filter bar */}
        <section className="relative z-10 px-8">
          <div className="mx-auto -mt-8 max-w-6xl rounded-xl border border-border bg-card p-6 shadow-lg">
            <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="lg:col-span-2">
                <label className="mb-2 block text-sm font-medium text-foreground">Search Projects</label>
                <div className="relative">
                  <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search by project name, area or code"
                    className="h-[50px] w-full rounded-lg border border-border bg-background pl-10 pr-3 text-sm text-foreground placeholder:text-muted-foreground"
                  />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-foreground">Location</label>
                <div className="relative">
                  <select className="h-12 w-full appearance-none rounded-lg border border-border bg-background px-3 text-sm text-foreground">
                    <option>All Locations</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-foreground">Price Range</label>
                <div className="relative">
                  <select className="h-12 w-full appearance-none rounded-lg border border-border bg-background px-3 text-sm text-foreground">
                    <option>Any Price</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-foreground">Property Type</label>
                <div className="flex items-end gap-3">
                  <div className="relative flex-1">
                    <select className="h-12 w-full appearance-none rounded-lg border border-border bg-background px-3 text-sm text-foreground">
                      <option>All Types</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                  <Button className="h-12 shrink-0 bg-primary-800 hover:bg-primary-800/90">
                    <Filter className="size-4" /> Filter
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Featured Projects */}
        <section className="px-8 py-20">
          <div className="mx-auto max-w-6xl">
            <div className="text-center">
              <h2 className="text-3xl font-bold text-foreground">Featured Projects</h2>
              <p className="mt-3 text-lg text-muted-foreground">
                Discover our best-selling and newly launched premium properties
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {FEATURED_PROJECTS.map((project) => (
                <div key={project.name} className="overflow-hidden rounded-xl bg-card shadow-lg">
                  <div className="relative h-48">
                    <img src={project.image} alt={project.name} className="size-full object-cover" />
                    <Badge
                      className={`absolute top-4 left-4 rounded-full ${
                        project.topTags[0].tone === "amber"
                          ? "bg-badge-approve text-badge-approve-foreground"
                          : "bg-secondary text-secondary-foreground"
                      }`}
                    >
                      {project.topTags[0].label}
                    </Badge>
                    <Badge
                      className={`absolute top-4 right-4 rounded-full ${
                        project.topTags[1].tone === "amber"
                          ? "bg-badge-approve text-badge-approve-foreground"
                          : "bg-secondary text-secondary-foreground"
                      }`}
                    >
                      {project.topTags[1].label}
                    </Badge>
                  </div>
                  <div className="p-6">
                    <h3 className="text-xl font-bold text-foreground">{project.name}</h3>
                    <p className="mt-2 text-muted-foreground">{project.area}</p>
                    <p className="mt-3 text-2xl font-bold text-primary-800">{project.price}</p>
                    <div className="mt-4 flex items-center gap-1.5 text-sm text-muted-foreground">
                      <BedDouble className="size-4" />
                      <span>{project.tags[0]}</span>
                      <span>•</span>
                      <Compass className="size-4" />
                      <span>{project.tags[1]}</span>
                    </div>
                    <div className="mt-5 flex gap-2">
                      <Button asChild className="flex-1 bg-primary-800 hover:bg-primary-800/90">
                        <Link to="/explore">View Details</Link>
                      </Button>
                      <Button variant="outline" size="icon" aria-label="Save project">
                        <Bookmark className="size-4" />
                      </Button>
                    </div>
                    <Button asChild className="mt-2 w-full bg-badge-approve text-badge-approve-foreground hover:bg-badge-approve/90">
                      <Link to="/explore">Book Now</Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* All Projects */}
        <section id="all-projects" className="bg-muted/40 px-8 py-16">
          <div className="mx-auto max-w-6xl">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-foreground">All Projects</h2>
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">Sort by:</span>
                <div className="relative">
                  <select className="h-10 appearance-none rounded-lg border border-border bg-background py-2 pr-9 pl-3 text-foreground">
                    <option>Latest</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {ALL_PROJECTS.map((project) => (
                <div key={project.name} className="overflow-hidden rounded-xl border border-border bg-card">
                  <div className="relative h-40">
                    <img src={project.image} alt={project.name} className="size-full object-cover" />
                    <Badge className={`absolute top-3 right-3 rounded ${STATUS_BADGE[project.status]}`}>
                      {project.status}
                    </Badge>
                  </div>
                  <div className="p-4">
                    <h3 className="font-bold text-foreground">{project.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{project.area}</p>
                    <p className="mt-2 text-lg font-bold text-primary-800">{project.price}</p>
                    <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                      <BedDouble className="size-3.5" />
                      <span>{project.tags[0]} •</span>
                      <Compass className="size-3.5" />
                      <span>{project.tags[1]}</span>
                    </div>
                    <div className="mt-3 flex gap-1">
                      {project.status === "Sold Out" ? (
                        <>
                          <Button disabled className="flex-1 text-xs" size="sm">
                            Sold Out
                          </Button>
                          <Button variant="outline" size="sm" className="text-xs">
                            Waitlist
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button asChild size="sm" className="flex-1 bg-primary-800 text-xs hover:bg-primary-800/90">
                            <Link to="/explore">Details</Link>
                          </Button>
                          <Button asChild size="sm" className="bg-badge-approve text-xs text-badge-approve-foreground hover:bg-badge-approve/90">
                            <Link to="/explore">Book</Link>
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-10 text-center">
              <Button variant="outline" size="lg">
                Load More Projects
              </Button>
            </div>
          </div>
        </section>

        {/* Need Help */}
        <section className="relative overflow-hidden bg-primary-800 px-8 py-16 text-center">
          <img aria-hidden src={interiorLivingFlat} alt="" className="absolute inset-0 size-full object-cover opacity-20" />
          <div className="relative mx-auto max-w-3xl">
            <h2 className="text-3xl font-bold text-white">Need Help?</h2>
            <p className="mt-3 text-xl text-primary-100">
              Our experts are here to guide you through your property journey
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
              <Button size="lg" className="bg-white text-primary-800 hover:bg-white/90">
                <Phone className="size-4" /> Call Support
              </Button>
              <Button size="lg" className="bg-badge-approve text-badge-approve-foreground hover:bg-badge-approve/90">
                <HelpCircle className="size-4" /> View FAQs
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-foreground px-8 py-12 text-background">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="inline-block rounded bg-primary-800 px-3 py-1.5 text-lg font-bold text-white">BDA</span>
            <p className="mt-4 text-background/60">
              Bangalore Development Authority - Your trusted partner for quality residential properties in
              Bangalore.
            </p>
            <div className="mt-6 flex gap-4 text-background/70">
              <Globe className="size-5" />
              <MessageCircle className="size-5" />
              <Share2 className="size-5" />
            </div>
          </div>
          <div>
            <h4 className="font-semibold text-white">Quick Links</h4>
            <ul className="mt-4 flex flex-col gap-3 text-background/60">
              <li><Link to="/v3" className="hover:text-background">Home</Link></li>
              <li><Link to="#all-projects" className="hover:text-background">Projects</Link></li>
              <li><Link to="#about" className="hover:text-background">About BDA</Link></li>
              <li><Link to="#contact" className="hover:text-background">Contact</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-white">Support</h4>
            <ul className="mt-4 flex flex-col gap-3 text-background/60">
              <li><Link to="#faqs" className="hover:text-background">FAQ</Link></li>
              <li><Link to="#help" className="hover:text-background">Help Center</Link></li>
              <li><Link to="#terms" className="hover:text-background">Terms & Conditions</Link></li>
              <li><Link to="#privacy" className="hover:text-background">Privacy Policy</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-white">Contact Info</h4>
            <ul className="mt-4 flex flex-col gap-3 text-background/60">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" /> BDA Complex, Kumara Krupa Road, Bangalore - 560001
              </li>
              <li className="flex items-center gap-2">
                <Phone className="size-4 shrink-0" /> +91 80 2234 5678
              </li>
              <li className="flex items-center gap-2">
                <Mail className="size-4 shrink-0" /> info@bdabangalore.gov.in
              </li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-6xl border-t border-background/10 pt-6 text-center text-sm text-background/50">
          © 2024 Bangalore Development Authority. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
