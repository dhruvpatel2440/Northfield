import "./service-model.css";

export function ServiceModel({ kind }: { kind: "web" | "design" }) {
  return <figure className={`service-model model-${kind}`} role="img" aria-label={kind === "web"
    ? "A dimensional silver laptop displaying a botanical studio website"
    : "Three Patel Farshan prints from Dhruv's portfolio: Navratri, Diwali and Follow Us"}>
    <div className="model-stage" aria-hidden="true">
      {kind === "web" ? <div className="studio-laptop">
        <div className="studio-screen"><div className="studio-page">
          <small>northfield.</small><strong>Field<br /><i>Notes.</i></strong><div className="studio-leaves" />
        </div></div>
        <div className="studio-deck"><div className="studio-keys" /><div className="studio-trackpad" /></div>
      </div> : <div className="portfolio-prints">
        {["navratri", "follow-us", "diwali"].map(name => (
          <div key={name} className={`portfolio-print print-${name}`}>
            <img src={`/media/design-prints/${name}.webp`} alt="" />
          </div>
        ))}
      </div>}
    </div>
  </figure>;
}
