export default function BusinessFields({ name, setName, zip, setZip, units, setUnits, currency, setCurrency }) {
  return <>
    <label>Business name<input value={name} maxLength={80} autoComplete="organization" placeholder="Willow Creek Farm" onChange={e => setName(e.target.value)}/></label>
    <label>ZIP or postal code<input value={zip} maxLength={12} autoComplete="postal-code" placeholder="Postal code" onChange={e => setZip(e.target.value)}/></label>
    <label>Preferred measurements<select value={units} onChange={e => setUnits(e.target.value)}>
      <option value="">No preference</option><option>US customary</option><option>Metric</option><option>Both</option>
    </select></label>
    <label>Preferred currency<select value={currency} onChange={e => setCurrency(e.target.value)}>
      <option value="">No preference</option>{["USD","CAD","GBP","EUR","AUD","Other"].map(c => <option key={c}>{c}</option>)}
    </select></label>
    <small>Saved for your profile only. Tools keep their original units and currency.</small>
  </>;
}
