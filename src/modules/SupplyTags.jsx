import { useLayoutEffect, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import JsBarcode from "jsbarcode";
import { QRCodeSVG } from "qrcode.react";
import { queueTags } from "../lib/tagTransfer.js";

function Tag({ item, width, height, details }) {
  const ref = useRef(null);
  const linear = item.tagFormat === "code128";
  useLayoutEffect(() => {
    if (linear) {
      JsBarcode(ref.current, item.barcode, {
        format: "CODE128",
        displayValue: false,
        height: 110,
        width: 3,
        margin: 30,
      });
      ref.current.setAttribute("width", width * 300);
      ref.current.setAttribute("height", height * 165);
    }
  }, [linear, item.barcode, width, height]);
  const w = width * 300,
    h = height * 300;
  const label = [
    item.name,
    item.barcode,
    ...(details
      ? [
          [item.vendor, (item.quantity || 1) + " " + (item.unit || "pack")]
            .filter(Boolean)
            .join(" · "),
        ]
      : []),
  ];
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="supplyTag"
      viewBox={`0 0 ${w} ${h}`}
      width={w}
      height={h}
    >
      <rect width={w} height={h} fill="white" />
      {linear ? (
        // JsBarcode resets the inner SVG's y to zero. Position its parent instead.
        <g transform={`translate(0 ${h * 0.18})`}>
          <svg ref={ref} preserveAspectRatio="none" />
        </g>
      ) : (
        <QRCodeSVG
          value={item.barcode}
          x={w * 0.5 - h * 0.275}
          y={h * 0.18}
          size={h * 0.55}
          marginSize={4}
        />
      )}
      {label.map((text, i) => (
        <text
          key={i}
          x={w / 2}
          y={h * [0.145, 0.81, 0.94][i]}
          fontFamily="Arial, sans-serif"
          textAnchor="middle"
          fontWeight={i ? 400 : 700}
          fontSize={Math.min(h * (i ? 0.091 : 0.12), (w * 1.32) / text.length)}
        >
          {text}
        </text>
      ))}
    </svg>
  );
}

async function png(node, index) {
  const image = new Image();
  image.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(node));
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext("2d").drawImage(image, 0, 0);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve));
  if (!blob) throw Error("Could not render tag");
  return new File([blob], "Supply-" + (index + 1) + ".png", {
    type: "image/png",
  });
}

export default function SupplyTags({ items, thermal, preview, uid, warn }) {
  const [selected, setSelected] = useState([]);
  const [size, setSize] = useState(["3", "2"]);
  const [details, setDetails] = useState(true);
  const [print, setPrint] = useState(0);
  const navigate = useNavigate();
  const paper = useRef(null);
  const [w, h] = size.map(Number);
  const valid = w >= 1 && w <= 8 && h >= 1 && h <= 6 && h <= w * 1.5;
  const chosen = items.filter((i) => selected.includes(i.id));
  const off = !chosen.length || !valid || preview;
  useEffect(() => {
    if (!print) return;
    const frame = requestAnimationFrame(() => {
      window.print();
      setPrint(0);
    });
    return () => cancelAnimationFrame(frame);
  }, [print]);
  async function transfer() {
    try {
      const files = [];
      for (const node of paper.current.querySelectorAll(".supplyTag"))
        files.push(await png(node, files.length));
      queueTags({ files, w, h, uid });
      navigate("/thermal-printer");
    } catch {
      warn("Could not prepare the queue. Try printing directly here.");
    }
  }
  return (
    <div className="supplyColumns">
      <section className="workspacePanel">
        <div className="supplyHeading">
          <h3>Choose supplies · {chosen.length} selected</h3>
          <button
            className="secondaryButton"
            onClick={() =>
              setSelected(
                selected.length === items.length ? [] : items.map((i) => i.id),
              )
            }
          >
            {selected.length === items.length
              ? "Clear selection"
              : "Select all"}
          </button>
        </div>
        <div className="supplyGallery">
          {" "}
          {items.map((i) => (
            <label key={i.id} className="supplyCheck tagChoice">
              <input
                type="checkbox"
                checked={selected.includes(i.id)}
                onChange={(e) =>
                  setSelected(
                    e.target.checked
                      ? [...selected, i.id]
                      : selected.filter((id) => id !== i.id),
                  )
                }
              />
              <span>
                {i.name} · {i.tagFormat === "code128" ? "Barcode" : "QR"}
              </span>
              {valid && (
                <div aria-hidden="true">
                  <Tag item={i} width={w} height={h} details={details} />
                </div>
              )}
            </label>
          ))}
        </div>
        {!items.length && <p>Save a supply in the library to create a tag.</p>}
      </section>
      <section className="workspacePanel">
        <h3>Label settings</h3>
        <div className="supplyActions">
          {["2×1", "3×2", "4×2", "4×6"].map((s) => (
            <button
              key={s}
              className="secondaryButton"
              onClick={() => setSize(s.split("×"))}
            >
              {s} in
            </button>
          ))}
        </div>
        <div className="supplyFields">
          {["Width (in)", "Height (in)"].map((t, i) => (
            <label key={t}>
              {t}
              <input
                type="number"
                min="1"
                max={i ? 6 : 8}
                step=".1"
                value={size[i]}
                onChange={(e) =>
                  setSize(size.map((s, j) => (i === j ? e.target.value : s)))
                }
              />
            </label>
          ))}
        </div>
        <label className="supplyCheck">
          <input
            type="checkbox"
            checked={details}
            onChange={(e) => setDetails(e.target.checked)}
          />
          Include supplier and quantity
        </label>
        {!valid && (
          <p>
            Choose a label at least 1 inch wide and no taller than 1.5 times its
            width.
          </p>
        )}
        <div ref={paper} className="supplyProof">
          {valid &&
            chosen.map((item) => (
              <Tag
                key={item.id}
                item={item}
                width={w}
                height={h}
                details={details}
              />
            ))}
        </div>
        <div className="supplyActions">
          <button
            disabled={off}
            className="secondaryButton"
            onClick={() => setPrint(1)}
          >
            Print one test label
          </button>
          <button
            disabled={off}
            className="primaryButton"
            onClick={() => setPrint(chosen.length)}
          >
            Print {chosen.length} tags
          </button>
          {thermal && (
            <button
              disabled={off}
              className="secondaryButton"
              onClick={transfer}
            >
              Send to Thermal Printer
            </button>
          )}
        </div>
      </section>
      {!!print &&
        createPortal(
          <div className="supplyPaper">
            <style>{`@media print{@page{size:${w}in ${h}in;margin:0}body> :not(.supplyPaper){display:none!important}.supplyPaper{display:block!important}.supplyTag{display:block;width:${w}in;height:${h}in;break-after:page}.supplyTag:last-child{break-after:auto}}`}</style>
            {chosen.slice(0, print).map((item) => (
              <Tag
                key={item.id}
                item={item}
                width={w}
                height={h}
                details={details}
              />
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
