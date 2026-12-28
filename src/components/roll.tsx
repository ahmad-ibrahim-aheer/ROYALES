/** Text whose letters roll up one after another. Screen readers get the plain text. */
export const Roll = ({ text }: { text: string }) => <span key={text} className="roll"><span className="sr" style={{ animation: "none" }}>{text}</span>{[...text].map((c, i) => <span key={i} aria-hidden="true" style={{ "--i": i } as React.CSSProperties}>{c}</span>)}</span>;
