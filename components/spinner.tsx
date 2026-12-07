export function Spinner({ label, fill = false }: { label: string; fill?: boolean }) {
  return (
    <div className={fill ? "spinner spinner-fill" : "spinner"} role="status" aria-label={label}>
      <span className="spinner-ring" />
    </div>
  );
}
