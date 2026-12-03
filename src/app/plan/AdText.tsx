/** Shows a job ad with **headings** in bold (the copy-paste version strips them). */
export function AdText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className} style={{ whiteSpace: "pre-wrap" }}>
      {text.split("\n").map((line, i) => {
        const m = line.match(/^\*\*(.+)\*\*$/);
        return m ? (
          <b key={i} style={{ display: "block", marginTop: i ? 6 : 0 }}>{m[1]}</b>
        ) : (
          <span key={i} style={{ display: "block", minHeight: "1em" }}>{line}</span>
        );
      })}
    </div>
  );
}
