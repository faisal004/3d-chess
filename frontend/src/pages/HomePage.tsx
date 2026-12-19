import ArenaCollection from "@/components/homePage/arena-collection";
import HeroSection from "@/components/homePage/hero-section";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";

const HomePage = () => (
  <div className="min-h-dvh bg-[#17120f]">
    <SiteHeader />
    <main>
      <HeroSection />
      <ArenaCollection />
    </main>
    <SiteFooter />
  </div>
);

export default HomePage;
