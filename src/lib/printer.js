export function testJob(labels, id) {
  const design = labels.find(label => label.id === id);
  return design ? [{ ...design, quantity: 1 }] : [];
}

export function connectionSupport(method, browser, secure, policy) {
  const usb = method === "usb";
  const name = usb ? "WebUSB" : "Web Bluetooth";
  if (!secure) return name + " requires a secure HTTPS page.";
  if (typeof browser?.[method]?.requestDevice !== "function") {
    return name + " is unavailable here. Try a supported desktop version of Chrome or Edge.";
  }
  if (policy?.features?.().includes(method) && !policy.allowsFeature(method)) {
    return name + " is blocked by this page’s permissions policy. Try opening the app in its own tab.";
  }
  return "";
}

export function printerError(method, error) {
  const usb = method === "usb";
  const name = usb ? "USB" : "Bluetooth";
  const message = String(error?.message || "");
  if (/cancel|no device selected/i.test(message)) return "No " + name + " printer was selected.";
  if (/bulk OUT endpoint/i.test(message)) return "This USB device has no compatible print endpoint. Select a USB label printer.";
  if (/no writable|no services|no characteristics|missing gatt/i.test(message)) {
    return "No compatible Bluetooth LE print service was found. Check that the printer supports BLE and TSPL. Classic Bluetooth alone won’t work.";
  }
  if (/adapter not available|bluetooth is turned off/i.test(message)) return "Bluetooth is unavailable. Turn it on and check the adapter.";
  if (/busy|in use/i.test(message)) return name + " is busy. Close other printer apps and reconnect.";
  if (["SecurityError", "NotAllowedError"].includes(error?.name) || /access denied|access was denied|permission|security/i.test(message)) {
    return usb ? "USB permission denied. Check site permissions and close other printer apps. The system driver may be using the printer."
      : "Bluetooth permission denied. Allow Bluetooth in your browser and system settings, then reconnect.";
  }
  if (error?.name === "NotFoundError") return "No " + name + " printer selected or found. Check power and try again.";
  return usb ? "USB connection failed. Check the cable, printer power and driver, then reconnect."
    : "Bluetooth connection failed. Check power, range and whether another device is connected.";
}
