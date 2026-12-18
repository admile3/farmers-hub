// Omit pressed for jump links. Filters and view switches expose their selection.
export default function ModuleShortcuts({ label, items }) {
  return (
    <div className="moduleShortcuts" role="group" aria-label={label}>
      {items.map(({ label: text, icon: Icon, count, pressed, disabled, onClick }) => (
        <button key={text} type="button" disabled={disabled} aria-pressed={pressed} onClick={onClick}>
          <Icon size={16} aria-hidden="true" />
          <span>{text}{count != null && <strong> {count}</strong>}</span>
        </button>
      ))}
    </div>
  );
}
