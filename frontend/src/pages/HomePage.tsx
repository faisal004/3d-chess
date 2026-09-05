import HeroSection from "@/components/homePage/hero-section";
import HowDoesWork from "@/components/homePage/how-does-work";
import SiteFooter from "@/components/layout/SiteFooter";

const HomePage = () => {
  return (
    <div className="flex min-h-svh w-full flex-col bg-ink">
      <HeroSection />
      <HowDoesWork />
      <SiteFooter />
    </div>
  );
};

export default HomePage;
