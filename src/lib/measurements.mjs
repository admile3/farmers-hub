// Ratios are relative to grams, US cups, or one count of a particular kind.
export const weights={mg:0.001,g:1,kg:1000,oz:28.349523125,lb:453.59237};
export const volumes={mL:1/236.5882365,L:1000/236.5882365,tsp:1/48,tbsp:1/16,
  "fl oz":1/8,cup:1,pt:2,qt:4,gal:16};
export const counts=["each","dozen","piece","package","can","stick","bunch","clove","custom"];
const fractions={"¼":1/4,"½":1/2,"¾":3/4,"⅓":1/3,"⅔":2/3,"⅛":1/8,"⅜":3/8,"⅝":5/8,"⅞":7/8,"⅕":.2,"⅖":.4,"⅗":.6,"⅘":.8,"⅙":1/6,"⅚":5/6};

export function quantity(input) {
  const s=String(input).trim().replaceAll("⁄","/");
  let n;
  if(/^\d+\.?\d*$|^\.\d+$/.test(s)) n=Number(s);
  else {
    const m=s.match(/^(?:(\d+)[ -]+)?(\d+)\s*\/\s*(\d+)$/);
    if(m) n=Number(m[1]||0)+Number(m[2])/Number(m[3]);
    else if(Object.hasOwn(fractions,s.at(-1)) && /^\d*$/.test(s.slice(0,-1).trim()))
      n=Number(s.slice(0,-1))+fractions[s.at(-1)];
  }
  return Number.isFinite(n)?n:null;
}

export function basis(unit) {
  if(Object.hasOwn(weights,unit)) return "g";
  if(Object.hasOwn(volumes,unit)) return "cup";
  if(counts.includes(unit)) return unit==="dozen"?"each":unit;
  throw new Error("Unknown unit");
}
export function ratio(unit) {
  return weights[unit] ?? volumes[unit] ?? (unit==="dozen"?12:1);
}
export function gramsPer(unit,factors={}) {
  const key=basis(unit);
  const factor=key==="g"?1:factors[key];
  const grams=factor*ratio(unit);
  return Number.isFinite(grams) && grams>0?grams:null;
}
const weightDisplay = new Intl.NumberFormat("en-US", {maximumFractionDigits:2, useGrouping:false});
function formatAmount(amount,unit) {
  return Object.hasOwn(weights,unit) ? weightDisplay.format(amount) : String(Number(amount.toPrecision(10)));
}

export function displayAmount(grams,measure={}) {
  const scale=gramsPer(measure.unit || "g",measure.factors);
  if(!scale) throw new Error("Ingredient weight required");
  return grams===""?"":formatAmount(grams/scale,measure.unit || "g");
}

// Other planner inputs retain their existing minute, Fahrenheit and foot values.
export const scales={
  min:{min:1,hr:60,sec:1/60},
  "°F":{"°F":1,"°C":1.8},
  ft:{ft:1,m:1/0.3048}
};
export function fieldScale(base,unit,factors) {
  if(scales[base]) return scales[base][unit];
  const grams=gramsPer(unit,factors);
  return grams ? grams/gramsPer(base) : null;
}
export function storedAmount(input,base,unit,factors) {
  const raw=String(input).trim();
  const signed=(base==="°F" || base==="ft") && raw.startsWith("-");
  const n=quantity(signed?raw.slice(1):raw);
  const scale=fieldScale(base,unit,factors);
  if(n===null || !scale) return null;
  const result=(signed?-n:n)*scale+(unit==="°C"?32:0);
  return Number.isFinite(result)?result:null;
}
export function fieldValue(value,base,unit,factors) {
  const scale=fieldScale(base,unit,factors);
  if(!scale) throw new Error("Conversion required");
  if(value==="" || value==null) return "";
  return (value-(unit==="°C"?32:0))/scale;
}
export function fieldAmount(value,base,unit,factors) {
  const amount=fieldValue(value,base,unit,factors);
  return amount===""?"":formatAmount(amount,unit);
}

// Suppress floating-point noise after a mode change without limiting recipes
// to two decimal places or changing an in-progress text value.
export function ingredientPercentDisplay(value) {
  return typeof value === "number" ? Number(value.toPrecision(14)) : value;
}
