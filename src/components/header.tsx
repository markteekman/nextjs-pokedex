import { LightIndicators } from "./light-indicators";

export function Header() {
  return (
    <header className="pokedex-header relative p-8 block-48">
      <div className="top-shape top-shape--shadow bg-pokedex-case-outer absolute inset-0"></div>
      <div className="top-shape bg-pokedex-case absolute inset-0 rounded-tl-4xl rounded-tr-4xl"></div>
      <LightIndicators />
      <div className="pokedex-header-vents" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </header>
  );
}
