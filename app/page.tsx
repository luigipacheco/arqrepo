import Explorer from "@/components/explorer";
import { toCard } from "@/lib/cards";
import { allCities, allVisits } from "@/lib/content";
import { SITE_TAGLINE } from "@/lib/site";

export default function Home() {
  const cards = allVisits().map(toCard);
  return (
    <>
      <h1 className="tagline">{SITE_TAGLINE}</h1>
      {cards.length ? <Explorer cards={cards} cities={allCities()} /> : (
        <div className="panel empty"><h2>No visits yet</h2><p>The first buildings are on their way.</p></div>
      )}
    </>
  );
}
