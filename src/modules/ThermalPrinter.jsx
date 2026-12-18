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
import ModuleGuideModal from "../components/ModuleGuideModal.jsx";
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

  try {
    await device.claimInterface(target.interfaceNumber);
  } catch (error) {
    const message = String(error?.message || error || "").toLowerCase();

    if (message.includes("busy")) {
      throw new Error(
        "The printer interface is busy. Close other printer utilities, driver windows, and other browser tabs, then try again."
      );
    }

    if (message.includes("access") || message.includes("permission") || message.includes("security")) {
      throw new Error(
        "Browser access was denied by the operating system. On many Windows thermal printers, the installed printer driver owns the USB interface, so Direct Print cannot claim it. Use Universal Print, or test Direct Print with a printer/interface that exposes WebUSB access."
      );
    }

    throw error;
  }

  if (target.alternateSetting) {
    await device.selectAlternateInterface(
      target.interfaceNumber,
      target.alternateSetting
    );
  }

  return target;
}

function getUsbConnectionErrorMessage(error) {
  const message = String(error?.message || error || "");
  const lower = message.toLowerCase();

  if (lower.includes("no device selected") || lower.includes("cancel")) {
    return "No USB printer was selected.";
  }

  if (lower.includes("access") || lower.includes("permission") || lower.includes("security")) {
    return "USB access was denied. Try Chrome or Edge on HTTPS, close other printer apps, unplug and reconnect the printer, then use Universal Print if the OS printer driver is blocking Direct Print.";
  }

  return message || "USB printer connection failed.";
}

function getBluetoothConnectionErrorMessage(error) {
  const message = String(error?.message || error || "");
  const lower = message.toLowerCase();

  if (lower.includes("cancel") || lower.includes("no device selected")) {
    return "No Bluetooth printer was selected.";
  }

  if (lower.includes("bluetooth adapter not available")) {
    return "Bluetooth is not available on this device or browser.";
  }

  if (lower.includes("gatt") || lower.includes("characteristic")) {
    return "The printer connected, but the browser could not find a writable BLE service. Many thermal printers use classic Bluetooth, which browser apps cannot access. Use USB Direct Print or Universal Print.";
  }

  return message || "Bluetooth printer connection failed.";
}

async function sendUsbJob({ device, jobBytes }) {
  const target = await prepareUsbPrinterDevice(device);

  try {
    const chunkSize = 16384;
    for (let index = 0; index < jobBytes.length; index += chunkSize) {
      const chunk = jobBytes.slice(index, index + chunkSize);
      await device.transferOut(target.endpointNumber, chunk);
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
    await characteristic.writeValueWithoutResponse(chunk);
  }
}

export default function ThermalPrinter() {
  const fileInputRef = useRef(null);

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

  const webUsbSupported = typeof navigator !== "undefined" && "usb" in navigator;
  const webBluetoothSupported =
    typeof navigator !== "undefined" && "bluetooth" in navigator;
  const directPrintSupported = directMethod === "usb" ? webUsbSupported : webBluetoothSupported;

  const currentLabels = useRef([]);
  const settingsRef = useRef(null);
  const preview = useRef(null);
  const [selected, setSelected] = useState(0);
  const [printPages, setPrintPages] = useState(false);
  const width = toPositiveNumber(labelWidth, DEFAULT_LABEL_WIDTH);
  const height = toPositiveNumber(labelHeight, DEFAULT_LABEL_HEIGHT);
  const size = `${width} × ${height} in`;
  const direct = printMode === "direct";
  const connected = Boolean(directMethod === "usb" ? usbDevice : bluetoothCharacteristic);
  const invalidSize = !(Number(labelWidth) >= 0.5 && Number(labelHeight) >= 0.5);
  const ready = labels.length > 0 && labels.every(label => label.quantity > 0) && !printing && !invalidSize &&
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
      if (currentLabels.current.length) flushSync(() => setPrintPages(true));
    };
    const after = () => setPrintPages(false);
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
      showStatus(getUsbConnectionErrorMessage(error), "error");
    }
  }

  async function restoreUsbPrinter() {
    if (!webUsbSupported) {
      showStatus("WebUSB is not supported in this browser. Try Chrome or Edge.", "error");
      return;
    }

    try {
      const devices = await navigator.usb.getDevices();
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
      showStatus(getUsbConnectionErrorMessage(error), "error");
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

      const server = await device.gatt.connect();
      const services = await server.getPrimaryServices();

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
        throw new Error("No writable Bluetooth characteristic found.");
      }

      setBluetoothDevice(device);
      setBluetoothCharacteristic(writableCharacteristic);
      showStatus(`Bluetooth printer selected: ${device.name || "Bluetooth device"}.`);
    } catch (error) {
      console.error(error);
      showStatus(getBluetoothConnectionErrorMessage(error), "error");
    }
  }

  async function handleUniversalPrint() {
    setPrinting(true);
    try {
      await Promise.all(labels.map(({ url }) => {
        const image = new Image();
        image.src = url;
        return image.decode();
      }));
      window.print();
    } catch {
      showStatus("Could not prepare the labels. Check each PNG in Preview.", "error");
    } finally {
      setPrinting(false);
    }
  }

  async function handleDirectPrint() {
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
        labels,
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

      showStatus(`Sent ${totalLabels} labels through ${directMethod === "usb" ? "WebUSB" : "Web Bluetooth"}.`);
    } catch (error) {
      console.error(error);
      showStatus(
        directMethod === "usb"
          ? getUsbConnectionErrorMessage(error)
          : getBluetoothConnectionErrorMessage(error),
        "error"
      );
    } finally {
      setPrinting(false);
    }
  }

  function handlePrint() {
    if (!ready) return;
    if (printMode === "universal") {
      handleUniversalPrint();
      return;
    }

    handleDirectPrint();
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

      <section className="thermalPrinterLayout" inert={printing || undefined}>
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
              <button aria-pressed={!direct} onClick={() => setPrintMode("universal")}><Printer size={16}/> Universal</button>
              <button aria-pressed={direct} onClick={() => setPrintMode("direct")}><PlugZap size={16}/> Direct</button>
            </div>
            {direct ? (
            <div className="thermalDirectConnectPanel">
              <div className="thermalTabs" role="group" aria-label="Connection">
                <button
                  aria-pressed={directMethod === "usb"}
                  type="button"
                  onClick={() => setDirectMethod("usb")}
                >
                  <Usb size={15} />
                  WebUSB
                </button>
                <button
                  aria-pressed={directMethod === "bluetooth"}
                  type="button"
                  onClick={() => setDirectMethod("bluetooth")}
                >
                  <Bluetooth size={15} />
                  Web Bluetooth
                </button>
              </div>

              <div className="thermalPrintNote">
                <strong>{connectedPrinterLabel}</strong>
                <span>
                  {connected ? "Connected and ready." : directMethod === "usb"
                    ? webUsbSupported
                      ? "Connect a USB printer and approve browser access."
                      : "WebUSB is not supported in this browser."
                    : webBluetoothSupported
                      ? "Bluetooth must be BLE compatible. Classic Bluetooth printers may not appear."
                      : "Web Bluetooth is not supported in this browser."}
                </span>
              </div>

              <button
                className="secondaryButton compactButton fullButton"
                type="button"
                disabled={!directPrintSupported} onClick={directMethod === "usb" ? connectUsbPrinter : connectBluetoothPrinter}
              >
                {directMethod === "usb" ? <Usb size={16} /> : <Bluetooth size={16} />}
                Connect {directMethod === "usb" ? "USB" : "Bluetooth"} Printer
              </button>

              {directMethod === "usb" && webUsbSupported ? (
                <button
                  className="secondaryButton compactButton fullButton"
                  type="button"
                  onClick={restoreUsbPrinter}
                >
                  <Usb size={16} />
                  Restore Approved USB Printer
                </button>
              ) : null}
              <p>Experimental · Requires a compatible TSPL printer. Use Universal if the connection is unavailable.</p>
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
          <footer>
            <button className="secondaryButton" disabled={!selected} onClick={() => setSelected(selected - 1)}>Previous</button>
            <strong>{selected + 1} of {labels.length}</strong>
            <button className="secondaryButton" disabled={selected === labels.length - 1} onClick={() => setSelected(selected + 1)}>Next</button>
          </footer>
        </>}
      </dialog>

      {createPortal(<div className="thermalPrintRoot" aria-hidden="true">
        <style>{`@page thermalLabel { size: ${width}in ${height}in; margin: 0; }`}</style>
        {printPages && labels.flatMap(label => Array.from({ length: label.quantity }, (_, index) => (
          <div className="thermalPrintPage" key={label.id + "-" + index}
            style={{ width: width + "in", height: height + "in" }}>
            <img src={label.url} alt="" style={{ objectFit: fitMode }} />
          </div>
        )))}
      </div>, document.body)}

      <ModuleGuideModal
        isOpen={showGuide}
        moduleKey="thermalPrinter"
        title="Thermal Printer Guide"
        onClose={() => setShowGuide(false)}
      >
        <ThermalPrinterGuideContent />
      </ModuleGuideModal>
    </div>
  );
}
