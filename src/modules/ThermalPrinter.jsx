import { takeTags } from "../lib/tagTransfer.js";
import { useAuth } from "../AuthContext.jsx";
import { connectionSupport, printerError, testJob } from "../lib/printer.js";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bluetooth,
  CircleHelp,
  FileImage,
  Copy,
  Eye,
  X,
  PlugZap,
  Printer,
  RotateCcw,
  Settings2,
  Trash2,
  Upload,
  Usb
} from "lucide-react";

import ModuleHero from "../components/ModuleHero.jsx";
import { createPortal, flushSync } from "react-dom";
import ModuleShortcuts from "../components/ModuleShortcuts.jsx";
import ModuleWalkthrough from "../components/ModuleWalkthrough.jsx";
import StatCard from "../components/StatCard.jsx";
import WorkspacePanel from "../components/WorkspacePanel.jsx";
import ThermalPrinterGuideContent from "../components/ThermalPrinterGuideContent.jsx";

const DEFAULT_LABEL_WIDTH = "3";
const DEFAULT_LABEL_HEIGHT = "2";
const DEFAULT_DPI = "203";

function makeId() {
  return `thermal-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sanitizeQuantity(value) {
  const number = parseInt(value, 10);
  if (Number.isNaN(number) || number < 1) return 1;
  return number;
}

function toPositiveNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : Number(fallback);
}

function textBytes(value) {
  return new TextEncoder().encode(value);
}

function concatBytes(parts) {
  const totalLength = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(totalLength);
  let offset = 0;

  parts.forEach((part) => {
    output.set(part, offset);
    offset += part.length;
  });

  return output;
}

function imageDataToTsplBitmapBytes(imageData, threshold = 160, invert = false) {
  const { width, height, data } = imageData;
  const bytesPerRow = Math.ceil(width / 8);
  const bitmap = new Uint8Array(bytesPerRow * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixelIndex = (y * width + x) * 4;
      const alpha = data[pixelIndex + 3];

      const red = data[pixelIndex];
      const green = data[pixelIndex + 1];
      const blue = data[pixelIndex + 2];
      const luminance = 0.299 * red + 0.587 * green + 0.114 * blue;

      let black = alpha > 20 && luminance < threshold;
      if (invert) black = !black;

      if (black) {
        const byteIndex = y * bytesPerRow + Math.floor(x / 8);
        const bitIndex = 7 - (x % 8);
        bitmap[byteIndex] |= 1 << bitIndex;
      }
    }
  }

  return { bitmap, bytesPerRow, height };
}

async function buildTsplJob({
  labels,
  labelWidth,
  labelHeight,
  dpi,
  speed,
  density,
  threshold,
  invert,
  fitMode
}) {
  const widthInches = toPositiveNumber(labelWidth, DEFAULT_LABEL_WIDTH);
  const heightInches = toPositiveNumber(labelHeight, DEFAULT_LABEL_HEIGHT);
  const dotsPerInch = toPositiveNumber(dpi, DEFAULT_DPI);
  const targetWidth = Math.round(widthInches * dotsPerInch);
  const targetHeight = Math.round(heightInches * dotsPerInch);

  const parts = [
    textBytes(`SIZE ${widthInches.toFixed(2)},${heightInches.toFixed(2)}\r\n`),
    textBytes("GAP 0.12,0\r\n"),
    textBytes("DIRECTION 1\r\n"),
    textBytes("REFERENCE 0,0\r\n"),
    textBytes(`SPEED ${speed}\r\n`),
    textBytes(`DENSITY ${density}\r\n`)
  ];

  for (const label of labels) {
    const image = new Image();
    image.src = label.url;
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, targetWidth, targetHeight);
    context.imageSmoothingEnabled = false;

    const scale =
      fitMode === "cover"
        ? Math.max(targetWidth / image.naturalWidth, targetHeight / image.naturalHeight)
        : Math.min(targetWidth / image.naturalWidth, targetHeight / image.naturalHeight);

    const drawWidth = Math.round(image.naturalWidth * scale);
    const drawHeight = Math.round(image.naturalHeight * scale);
    const drawX = Math.round((targetWidth - drawWidth) / 2);
    const drawY = Math.round((targetHeight - drawHeight) / 2);

    context.drawImage(image, drawX, drawY, drawWidth, drawHeight);

    const imageData = context.getImageData(0, 0, targetWidth, targetHeight);
    const { bitmap, bytesPerRow, height } = imageDataToTsplBitmapBytes(
      imageData,
      Number(threshold),
      invert
    );

    parts.push(textBytes("CLS\r\n"));
    parts.push(textBytes(`BITMAP 0,0,${bytesPerRow},${height},0,`));
    parts.push(bitmap);
    parts.push(textBytes("\r\n"));
    parts.push(textBytes(`PRINT ${label.quantity},1\r\n`));
  }

  return concatBytes(parts);
}

function getUsbBulkOutEndpoint(device) {
  const configuration = device?.configuration;
  const candidates = [];

  configuration?.interfaces?.forEach((iface) => {
    iface.alternates.forEach((alternate) => {
      const endpoint = alternate.endpoints.find(
        (item) => item.direction === "out" && item.type === "bulk"
      );

      if (endpoint) {
        candidates.push({
          interfaceNumber: iface.interfaceNumber,
          alternateSetting: alternate.alternateSetting,
          endpointNumber: endpoint.endpointNumber
        });
      }
    });
  });

  return candidates[0] || null;
}

async function prepareUsbPrinterDevice(device) {
  if (!device) throw new Error("No USB printer connected.");

  if (!device.opened) {
    await device.open();
  }

  if (device.configuration === null) {
    await device.selectConfiguration(1);
  }

  const target = getUsbBulkOutEndpoint(device);

  if (!target) {
    throw new Error(
      "This USB device did not expose a bulk OUT endpoint the browser can write to. Universal Print should still work."
    );
  }

  await device.claimInterface(target.interfaceNumber);

  if (target.alternateSetting) {
    await device.selectAlternateInterface(
      target.interfaceNumber,
      target.alternateSetting
    );
  }

  return target;
}

async function sendUsbJob({ device, jobBytes }) {
  const target = await prepareUsbPrinterDevice(device);

  try {
    const chunkSize = 16384;
    for (let index = 0; index < jobBytes.length; index += chunkSize) {
      const chunk = jobBytes.slice(index, index + chunkSize);
      const result = await device.transferOut(target.endpointNumber, chunk);
      if (result.status !== "ok" || result.bytesWritten !== chunk.length) throw new Error("Partial USB transfer");
    }
  } finally {
    try {
      await device.releaseInterface(target.interfaceNumber);
    } catch {
      // Some browsers or drivers keep the interface claimed until page close.
    }
  }
}

async function sendBluetoothJob({ characteristic, jobBytes }) {
  if (!characteristic) {
    throw new Error("No Bluetooth write characteristic connected.");
  }

  const chunkSize = 180;
  for (let index = 0; index < jobBytes.length; index += chunkSize) {
    const chunk = jobBytes.slice(index, index + chunkSize);
    if (characteristic.properties.writeWithoutResponse && characteristic.writeValueWithoutResponse) {
      await characteristic.writeValueWithoutResponse(chunk);
    } else if (characteristic.properties.write && characteristic.writeValueWithResponse) {
      await characteristic.writeValueWithResponse(chunk);
    } else {
      await characteristic.writeValue(chunk);
    }
  }
}

export default function ThermalPrinter() {
  const fileInputRef = useRef(null);
  const {user} = useAuth();
  useEffect(() => {
    const batch=takeTags(user?.uid);
    if (!batch) return;
    setLabelWidth(String(batch.w));
    setLabelHeight(String(batch.h));
    addFiles(batch.files);
  }, [user?.uid]);

  const [labels, setLabels] = useState([]);
  const [draggedId, setDraggedId] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState("success");
  const [showGuide, setShowGuide] = useState(false);

  const [printMode, setPrintMode] = useState("universal");
  const [directMethod, setDirectMethod] = useState("usb");
  const [usbDevice, setUsbDevice] = useState(null);
  const [bluetoothDevice, setBluetoothDevice] = useState(null);
  const [bluetoothCharacteristic, setBluetoothCharacteristic] = useState(null);
  const [printing, setPrinting] = useState(false);

  const [printSpeed, setPrintSpeed] = useState("2");
  const [printDensity, setPrintDensity] = useState("10");
  const [labelWidth, setLabelWidth] = useState(DEFAULT_LABEL_WIDTH);
  const [labelHeight, setLabelHeight] = useState(DEFAULT_LABEL_HEIGHT);
  const [dpi, setDpi] = useState(DEFAULT_DPI);
  const [threshold, setThreshold] = useState("160");
  const [invert, setInvert] = useState(false);
  const [fitMode, setFitMode] = useState("contain");
  const [dropActive, setDropActive] = useState(false);

  const totalLabels = useMemo(
    () => labels.reduce((sum, label) => sum + Number(label.quantity), 0),
    [labels]
  );

  const [connectionError, setConnectionError] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [testId, setTestId] = useState("");
  const testDesign = labels.find(item => item.id === testId) || labels[0];
  const pendingPrint = useRef(null);
  const support = method => connectionSupport(method, navigator, window.isSecureContext, document.featurePolicy);
  const webUsbSupported = !support("usb");
  const webBluetoothSupported = !support("bluetooth");
  const unavailable = support(directMethod);

  function switchMode(mode, method = directMethod) {
    setPrintMode(mode);
    setDirectMethod(method);
    setConnectionError("");
    setStatusMessage("");
  }

  async function connect(action) {
    setConnectionError("");
    setStatusMessage("");
    // A canceled device change must not leave the previous printer armed.
    if (directMethod === "usb") setUsbDevice(null);
    else {
      setBluetoothCharacteristic(null);
      setBluetoothDevice(null);
    }
    setConnecting(true);
    try { await action(); }
    finally { setConnecting(false); }
  }

  const currentLabels = useRef([]);
  const settingsRef = useRef(null);
  const preview = useRef(null);
  const [selected, setSelected] = useState(0);
  const [printPages, setPrintPages] = useState(null);
  const width = toPositiveNumber(labelWidth, DEFAULT_LABEL_WIDTH);
  const height = toPositiveNumber(labelHeight, DEFAULT_LABEL_HEIGHT);
  const size = `${width} × ${height} in`;
  const direct = printMode === "direct";
  const connected = Boolean(directMethod === "usb" ? usbDevice : bluetoothCharacteristic);
  const invalidSize = !(Number(labelWidth) >= 0.5 && Number(labelHeight) >= 0.5);
  const ready = labels.length > 0 && labels.every(label => label.quantity > 0) && !printing && !connecting && !invalidSize &&
    (!direct || (connected && Number(threshold) >= 1 && Number(threshold) <= 254));
  const active = labels[selected];

  function openPreview(index) {
    if (!labels.length) return;
    setSelected(index);
    preview.current.showModal();
  }

  useEffect(() => {
    currentLabels.current = labels;
  }, [labels]);

  useEffect(() => {
    const before = () => {
      const job = pendingPrint.current ?? currentLabels.current;
      if (job.length) flushSync(() => setPrintPages(job));
    };
    const after = () => {
      pendingPrint.current = null;
      setPrintPages(null);
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
      currentLabels.current.forEach(label => URL.revokeObjectURL(label.url));
    };
  }, []);

  useEffect(() => {
    if (!statusMessage) return undefined;

    const timer = window.setTimeout(() => setStatusMessage(""), 3500);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  useEffect(() => {
    if (!webUsbSupported) return undefined;

    const handleDisconnect = (event) => {
      if (usbDevice && event.device === usbDevice) {
        setUsbDevice(null);
        showStatus("USB printer disconnected.", "error");
      }
    };

    navigator.usb.addEventListener("disconnect", handleDisconnect);

    return () => {
      navigator.usb.removeEventListener("disconnect", handleDisconnect);
    };
  }, [usbDevice, webUsbSupported]);

  useEffect(() => {
    if (!bluetoothDevice) return undefined;

    const handleDisconnect = () => {
      setBluetoothCharacteristic(null);
      showStatus("Bluetooth printer disconnected.", "error");
    };

    bluetoothDevice.addEventListener("gattserverdisconnected", handleDisconnect);

    return () => {
      bluetoothDevice.removeEventListener("gattserverdisconnected", handleDisconnect);
    };
  }, [bluetoothDevice]);

  function showStatus(message, type = "success") {
    setStatusMessage(message);
    setStatusType(type);
  }

  function addFiles(fileList) {
    const pngFiles = Array.from(fileList || []).filter(
      (file) => file.type === "image/png" || file.name.toLowerCase().endsWith(".png")
    );

    if (!pngFiles.length) {
      showStatus("Upload PNG files only.", "error");
      return;
    }

    const newLabels = pngFiles.map((file) => ({
      id: makeId(),
      name: file.name,
      url: URL.createObjectURL(file),
      quantity: 1
    }));

    setLabels((current) => [...current, ...newLabels]);
    if (pngFiles.length !== fileList.length) showStatus("Only PNG files were added.", "error");
    else setStatusMessage("");
  }

  function removeLabel(labelId) {
    const target = labels.find(label => label.id === labelId);
    if (target) URL.revokeObjectURL(target.url);
    setLabels(current => current.filter(label => label.id !== labelId));
  }

  function updateQuantity(labelId, value) {
    const quantity = value === "" ? "" : sanitizeQuantity(value);

    setLabels((current) =>
      current.map((label) =>
        label.id === labelId ? { ...label, quantity } : label
      )
    );
  }

  function moveLabel(labelId, direction) {
    setLabels((current) => {
      const index = current.findIndex((label) => label.id === labelId);
      if (index < 0) return current;

      const nextIndex = direction === "up" ? index - 1 : index + 1;
      if (nextIndex < 0 || nextIndex >= current.length) return current;

      const updated = [...current];
      const [moved] = updated.splice(index, 1);
      updated.splice(nextIndex, 0, moved);

      return updated;
    });
  }

  function reorderLabels(sourceId, targetId) {
    if (!sourceId || !targetId || sourceId === targetId) return;

    setLabels((current) => {
      const sourceIndex = current.findIndex((label) => label.id === sourceId);
      const targetIndex = current.findIndex((label) => label.id === targetId);

      if (sourceIndex < 0 || targetIndex < 0) return current;

      const updated = [...current];
      const [moved] = updated.splice(sourceIndex, 1);
      updated.splice(targetIndex, 0, moved);

      return updated;
    });
  }

  function resetQuantities() {
    setLabels((current) => current.map((label) => ({ ...label, quantity: 1 })));
    showStatus("All quantities reset to 1.");
  }

  function clearAllLabels() {
    if (!window.confirm("Remove all labels from this print queue?")) return;
    labels.forEach((label) => URL.revokeObjectURL(label.url));
    setLabels([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
    showStatus("Label batch cleared.");
  }

  async function connectUsbPrinter() {
    if (!webUsbSupported) {
      showStatus("WebUSB is not supported in this browser. Try Chrome or Edge.", "error");
      return;
    }

    try {
      const device = await navigator.usb.requestDevice({ filters: [] });
      const target = await prepareUsbPrinterDevice(device);

      try {
        await device.releaseInterface(target.interfaceNumber);
      } catch {
        // Safe to ignore. Some drivers do not release until the page closes.
      }

      setUsbDevice(device);
      showStatus(`USB printer ready: ${device.productName || "USB device"}.`);
    } catch (error) {
      console.error(error);
      setConnectionError(printerError("usb", error));
    }
  }

  async function restoreUsbPrinter() {
    if (!webUsbSupported) {
      showStatus("WebUSB is not supported in this browser. Try Chrome or Edge.", "error");
      return;
    }

    try {
      const devices = await navigator.usb.getDevices();
      if (devices.length > 1) {
        setConnectionError("Multiple USB devices are approved. Use Connect USB Printer to choose a printer.");
        return;
      }
      const device = devices[0];

      if (!device) {
        showStatus("No previously approved USB printer was found. Use Connect USB Printer first.", "error");
        return;
      }

      const target = await prepareUsbPrinterDevice(device);

      try {
        await device.releaseInterface(target.interfaceNumber);
      } catch {
        // Safe to ignore.
      }

      setUsbDevice(device);
      showStatus(`USB printer restored: ${device.productName || "USB device"}.`);
    } catch (error) {
      console.error(error);
      setConnectionError(printerError("usb", error));
    }
  }

  async function connectBluetoothPrinter() {
    if (!webBluetoothSupported) {
      showStatus("Web Bluetooth is not supported in this browser. Try Chrome or Edge.", "error");
      return;
    }

    try {
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          "0000ffe0-0000-1000-8000-00805f9b34fb",
          "0000ff00-0000-1000-8000-00805f9b34fb",
          "0000ae30-0000-1000-8000-00805f9b34fb"
        ]
      });

      if (!device.gatt) throw new Error("Missing GATT");
      const server = await device.gatt.connect();
      const services = await server.getPrimaryServices().catch(error => {
        if (error.name === "NotFoundError") return [];
        throw error;
      });

      let writableCharacteristic = null;

      for (const service of services) {
        const characteristics = await service.getCharacteristics();
        writableCharacteristic = characteristics.find(
          (characteristic) =>
            characteristic.properties.writeWithoutResponse ||
            characteristic.properties.write
        );

        if (writableCharacteristic) break;
      }

      if (!writableCharacteristic) {
        device.gatt.disconnect?.();
        throw new Error("No writable Bluetooth characteristic found.");
      }

      setBluetoothDevice(device);
      setBluetoothCharacteristic(writableCharacteristic);
      showStatus(`Bluetooth printer selected: ${device.name || "Bluetooth device"}.`);
    } catch (error) {
      console.error(error);
      setConnectionError(printerError("bluetooth", error));
    }
  }

  async function handleUniversalPrint(job) {
    setPrinting(true);
    try {
      await Promise.all(job.map(({ url }) => {
        const image = new Image();
        image.src = url;
        return image.decode();
      }));
      pendingPrint.current = job;
      window.print();
    } catch {
      pendingPrint.current = null;
      showStatus("Could not prepare the labels. Check each PNG in Preview.", "error");
    } finally {
      setPrinting(false);
    }
  }

  async function handleDirectPrint(job, testing) {
    if (!labels.length) {
      showStatus("Upload at least one PNG before printing.", "error");
      return;
    }

    if (directMethod === "usb" && !usbDevice) {
      showStatus("Connect a USB printer first.", "error");
      return;
    }

    if (directMethod === "bluetooth" && !bluetoothCharacteristic) {
      showStatus("Connect a Bluetooth printer first.", "error");
      return;
    }

    setPrinting(true);

    try {
      const jobBytes = await buildTsplJob({
        labels: job,
        labelWidth,
        labelHeight,
        dpi,
        speed: printSpeed,
        density: printDensity,
        threshold,
        invert,
        fitMode
      });

      if (directMethod === "usb") {
        await sendUsbJob({ device: usbDevice, jobBytes });
      } else {
        await sendBluetoothJob({
          characteristic: bluetoothCharacteristic,
          jobBytes
        });
      }

      showStatus(`Sent ${testing ? "one test label" : totalLabels + " labels"} through ${directMethod === "usb" ? "WebUSB" : "Web Bluetooth"}.`);
    } catch (error) {
      setConnectionError(printerError(directMethod, error) + " Check the printer before retrying to avoid duplicates.");
    } finally {
      setPrinting(false);
    }
  }

  function printJob(job, testing) {
    if (!ready || !job.length) return;
    setConnectionError("");
    setStatusMessage("");
    if (direct) handleDirectPrint(job, testing);
    else handleUniversalPrint(job);
  }

  function handlePrint() {
    printJob(labels, false);
  }

  function printTest(design) {
    if (!ready || !design) return;
    preview.current.close();
    setTestId(design.id);
    printJob(testJob(labels, design.id), true);
  }

  function handleDrop(event) {
    event.preventDefault();
    setDropActive(false);

    if (event.dataTransfer?.files?.length) {
      addFiles(event.dataTransfer.files);
    }
  }

  const connectedPrinterLabel =
    directMethod === "usb"
      ? usbDevice?.productName || usbDevice?.manufacturerName || (connected ? "USB printer" : "Not connected")
      : connected ? bluetoothDevice?.name || "Bluetooth printer" : "Not connected";

  return (
    <div className="modulePage thermalPrinterModule" style={{ "--paper-ratio": width / height }}>
      {statusMessage ? (
        <div role="status" className={`floatingStatus ${statusType}`}>
          <span>ⓘ</span>
          <span>{statusMessage}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setStatusMessage("")}>
            ×
          </button>
        </div>
      ) : null}

      <ModuleHero eyebrow="Labels & packaging" title="Thermal Printer" accent="thermal" icon={Printer}
        description="Arrange PNG labels, set quantities and print a batch."
        actions={[{ label: "Guide", icon: CircleHelp, variant: "secondary", onClick: () => setShowGuide(true) }]} />

      <ModuleShortcuts label="Label printing" items={[
        { label: "Upload PNGs", icon: Upload, onClick: () => fileInputRef.current.click(), disabled: printing },
        { label: "Preview", icon: Eye, onClick: () => openPreview(0), disabled: !labels.length },
        { label: "Print settings", icon: Settings2, onClick: () => {
          settingsRef.current.focus({ preventScroll: true });
          settingsRef.current.scrollIntoView({ block: "start" });
        } },
        { label: printing ? "Printing…" : "Print batch", icon: Printer, onClick: handlePrint, disabled: !ready }
      ]} />
      <section className="hubStatGrid catalogStats" aria-label="Batch summary" aria-live="polite">
        <StatCard icon={FileImage} label="Designs" value={labels.length} accent="orders" />
        <StatCard icon={Copy} label="Total labels" value={totalLabels} accent="market" />
        <StatCard icon={Settings2} label="Label size" value={size} accent="pricing" />
        <StatCard icon={Printer} label="Print mode" value={!direct ? "Universal" : directMethod === "usb" ? "USB" : "Bluetooth"} accent="thermal" />
      </section>
      <input ref={fileInputRef} className="hiddenFileInput" type="file" aria-label="PNG labels"
        accept=".png,image/png" multiple onChange={event => {
          addFiles(event.target.files);
          event.target.value = "";
        }} />

      <section className="thermalPrinterLayout" inert={printing || connecting || undefined}>
        <WorkspacePanel eyebrow="Batch" title="Print queue" className="thermalBatchPanel"
          actions={labels.length ? [
            { label: "Reset quantities", icon: RotateCcw, variant: "secondary", onClick: resetQuantities },
            { label: "Clear all", icon: Trash2, variant: "secondary", onClick: clearAllLabels }
          ] : []}>
          <button type="button" className={`thermalDropzone ${dropActive ? "dragover" : ""}`}
            onClick={() => fileInputRef.current.click()}
            onDragOver={event => { event.preventDefault(); setDropActive(true); }}
            onDragLeave={() => setDropActive(false)} onDrop={handleDrop}>
            <Upload size={24} />
            <strong>{labels.length ? "Add more PNGs" : "Drop PNG labels here"}</strong>
            <span>or browse files</span>
          </button>
          {labels.length ? <>
            <p>Drag to reorder or use the arrows. Select a thumbnail to preview.</p>
            <ol className="thermalQueue">
              {labels.map((label, index) => (
                <li key={label.id} draggable onDragStart={event => {
                  event.dataTransfer.setData("text/plain", label.id);
                  setDraggedId(label.id);
                }} onDragEnd={() => setDraggedId("")}
                  onDragOver={event => event.preventDefault()}
                  onDrop={event => { event.preventDefault(); reorderLabels(draggedId, label.id); }}>
                  <button className="thermalThumb" aria-label={"Preview " + label.name} onClick={() => openPreview(index)}>
                    <img src={label.url} draggable={false} alt="" />
                  </button>
                  <div className="thermalFile"><small>Design {index + 1}</small><strong>{label.name}</strong></div>
                  <div className="thermalControls">
                    <button className="iconButton" disabled={!index} onClick={() => moveLabel(label.id,"up")}
                      aria-label={"Move up " + label.name}><ArrowUp size={16}/></button>
                    <button className="iconButton" disabled={index === labels.length - 1} onClick={() => moveLabel(label.id,"down")}
                      aria-label={"Move down " + label.name}><ArrowDown size={16}/></button>
                    <label>Qty<input type="number" min="1" step="1" value={label.quantity}
                      aria-label={"Quantity for " + label.name} onWheel={event => event.currentTarget.blur()}
                      onBlur={event => { if (!event.target.value) updateQuantity(label.id, "1"); }}
                      onChange={event => updateQuantity(label.id,event.target.value)} /></label>
                    <button className="iconButton danger" aria-label={"Remove " + label.name}
                      onClick={() => removeLabel(label.id)}><Trash2 size={16}/></button>
                  </div>
                </li>
              ))}
            </ol>
          </> : <p>Choose one or more files. Each design starts with one copy.</p>}
        </WorkspacePanel>

        <div ref={settingsRef} tabIndex={-1} className="thermalSetup">
          <WorkspacePanel eyebrow="Printer" title="Print settings" className="thermalSettingsPanel">
            <div className="thermalTabs" role="group" aria-label="Print mode">
              <button aria-pressed={!direct} onClick={() => switchMode("universal")}><Printer size={16}/> Universal</button>
              <button aria-pressed={direct} onClick={() => switchMode("direct")}><PlugZap size={16}/> Direct</button>
            </div>
            {direct ? (
            <div className="thermalDirectConnectPanel">
              <div className="thermalTabs" role="group" aria-label="Connection">
                <button
                  aria-pressed={directMethod === "usb"}
                  type="button"
                  onClick={() => switchMode("direct", "usb")}
                >
                  <Usb size={15} />
                  WebUSB
                </button>
                <button
                  aria-pressed={directMethod === "bluetooth"}
                  type="button"
                  onClick={() => switchMode("direct", "bluetooth")}
                >
                  <Bluetooth size={15} />
                  Web Bluetooth
                </button>
              </div>

              <div className="thermalPrintNote">
                <strong>{directMethod === "usb" ? "USB" : "Bluetooth"} · {connected ? connectedPrinterLabel :
                  unavailable ? "Unavailable" : connecting ? "Connecting…" : "Browser supported"}</strong>
                <span>{unavailable || (connected ? "Connected. Check one label before sending the batch." :
                  directMethod === "usb" ? "Choose a TSPL printer plugged into this device."
                    : "Requires Bluetooth Low Energy (BLE) and a compatible TSPL print service.")}</span>
                {connectionError && <span role="alert">{connectionError}</span>}
                {(unavailable || connectionError) &&
                  <button className="secondaryButton" onClick={() => switchMode("universal")}>
                    <Printer size={16}/> Use Universal Print
                  </button>}
              </div>

              <button
                className="secondaryButton compactButton fullButton"
                type="button"
                disabled={!!unavailable} onClick={() => connect(directMethod === "usb" ? connectUsbPrinter : connectBluetoothPrinter)}
              >
                {directMethod === "usb" ? <Usb size={16} /> : <Bluetooth size={16} />}
                Connect {directMethod === "usb" ? "USB" : "Bluetooth"} Printer
              </button>

              {directMethod === "usb" && webUsbSupported ? (
                <button
                  className="secondaryButton compactButton fullButton"
                  type="button"
                  onClick={() => connect(restoreUsbPrinter)}
                >
                  <Usb size={16} />
                  Restore Approved USB Printer
                </button>
              ) : null}
              <p>Direct printing is experimental. Check your model’s command language before printing.</p>
            </div>
          ) : <p>Use your browser’s print dialog. Choose the matching paper size, 100% scale and no margins.</p>}

          <div className="thermalFields">
            <label>
              Width (in)
              <input
                type="number"
                min="0.5"
                step="any"
                value={labelWidth}
                onChange={(event) => setLabelWidth(event.target.value)}
              />
            </label>

            <label>
              Height (in)
              <input
                type="number"
                min="0.5"
                step="any"
                value={labelHeight}
                onChange={(event) => setLabelHeight(event.target.value)}
              />
            </label>

            <label>
              Image fit
              <select value={fitMode} onChange={(event) => setFitMode(event.target.value)}>
                <option value="contain">Fit entire image</option>
                <option value="cover">Fill and crop</option>
              </select>
            </label>

            {printMode === "direct" ? (
              <>
                <label>Resolution
                  <select value={dpi} onChange={event => setDpi(event.target.value)}>
                    <option value="203">203 DPI</option><option value="300">300 DPI</option>
                  </select>
                </label>
                <label>
                  Speed
                  <select
                    value={printSpeed}
                    onChange={(event) => setPrintSpeed(event.target.value)}
                  >
                    <option value="1">1, slowest</option>
                    <option value="2">2, slow</option>
                    <option value="3">3, medium</option>
                    <option value="4">4, fast</option>
                    <option value="5">5, fastest</option>
                  </select>
                </label>

                <label>
                  Density
                  <select
                    value={printDensity}
                    onChange={(event) => setPrintDensity(event.target.value)}
                  >
                    <option value="6">6, lighter</option>
                    <option value="8">8, standard</option>
                    <option value="10">10, darker</option>
                    <option value="12">12, very dark</option>
                    <option value="15">15, maximum</option>
                  </select>
                </label>

                <label>
                  Black Threshold
                  <input
                    type="number"
                    min="1"
                    max="254"
                    step="1"
                    value={threshold}
                    onChange={(event) => setThreshold(event.target.value)}
                  />
                </label>

                <label className="toggleField thermalToggleField">
                  <span>Invert black / white</span>
                  <input
                    type="checkbox"
                    checked={invert}
                    onChange={(event) => setInvert(event.target.checked)}
                  />
                </label>
              </>
            ) : null}
          </div>

          {invalidSize && <p role="alert">Enter a width and height of at least 0.5 inches.</p>}
          {direct && !(Number(threshold) >= 1 && Number(threshold) <= 254) &&
            <p role="alert">Enter a threshold between 1 and 254.</p>}
          <div className="thermalTest">
            <label>Test design
              <select value={testDesign?.id || ""} disabled={!labels.length}
                onChange={event => setTestId(event.target.value)}>
                {!labels.length && <option value="">Upload a PNG first</option>}
                {labels.map((label, index) => <option key={label.id} value={label.id}>{index + 1}. {label.name}</option>)}
              </select>
            </label>
            <button className="secondaryButton fullButton" disabled={!ready} onClick={() => printTest(testDesign)}>
              <Printer size={16}/> Print one test label
            </button>
            <p>Batch quantities stay unchanged.{!direct && " Set copies to 1 in the print dialog."}</p>
          </div>
          <button className="primaryButton fullButton" onClick={handlePrint} disabled={!ready}>
            <Printer size={16} />{printing ? "Printing…" : totalLabels ? `Print ${totalLabels} label${totalLabels === 1 ? "" : "s"}` : "Print batch"}
          </button>
          </WorkspacePanel>
        </div>
      </section>

      <dialog className="thermalPreview" ref={preview} aria-label="Label preview">
        {active && <>
          <header><strong>{active.name}</strong><button className="iconButton" aria-label="Close preview"
            onClick={() => preview.current.close()}><X size={18}/></button></header>
          <div className="thermalCanvas">
            <img src={active.url} alt={active.name} style={{ objectFit: fitMode }} />
          </div>
          <p>{size} · Qty {active.quantity} · {fitMode === "cover" ? "Fill and crop" : "Fit entire image"}</p>
          <button className="secondaryButton thermalPreviewTest" disabled={!ready} onClick={() => printTest(active)}>
            <Printer size={16}/> Print one test label
          </button>
          <footer>
            <button className="secondaryButton" disabled={!selected} onClick={() => setSelected(selected - 1)}>Previous</button>
            <strong>{selected + 1} of {labels.length}</strong>
            <button className="secondaryButton" disabled={selected === labels.length - 1} onClick={() => setSelected(selected + 1)}>Next</button>
          </footer>
        </>}
      </dialog>

      {createPortal(<div className="thermalPrintRoot" aria-hidden="true">
        <style>{`@page thermalLabel { size: ${width}in ${height}in; margin: 0; }`}</style>
        {printPages && printPages.flatMap(label => Array.from({ length: label.quantity }, (_, index) => (
          <div className="thermalPrintPage" key={label.id + "-" + index}
            style={{ width: width + "in", height: height + "in" }}>
            <img src={label.url} alt="" style={{ objectFit: fitMode }} />
          </div>
        )))}
      </div>, document.body)}

      <ModuleWalkthrough
        result={labels.length ? "Labels loaded" : ""}
        isOpen={showGuide}
        moduleKey="thermalPrinter"
        title="Thermal Printer Guide"
        onClose={() => setShowGuide(false)}
      >
        <ThermalPrinterGuideContent />
      </ModuleWalkthrough>
    </div>
  );
}
