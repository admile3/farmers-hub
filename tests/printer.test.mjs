import test from "node:test";
import assert from "node:assert/strict";
import { connectionSupport, printerError, testJob } from "../src/lib/printer.js";

test("a test prints only one copy of the requested design without changing the queue", () => {
  const queue = [{ id: "a", quantity: 4 }, { id: "b", quantity: 7 }];
  assert.deepEqual(testJob(queue, "b"), [{ id: "b", quantity: 1 }]);
  assert.deepEqual(testJob(queue, "missing"), []);
  assert.deepEqual(queue.map(row => row.quantity), [4,7]);
});
test("browser capability, page policy and hardware permissions are distinct", () => {
  const browser = { usb: { requestDevice() {} } };
  assert.equal(connectionSupport("usb", browser, true), "");
  assert.match(connectionSupport("bluetooth", browser, true), /Bluetooth is unavailable/);
  assert.match(connectionSupport("usb", browser, false), /HTTPS/);
  assert.match(connectionSupport("usb", browser, true, {features: () => ["usb"], allowsFeature: () => false}), /policy/);
  for (const method of ["usb", "bluetooth"]) {
    assert.match(printerError(method, {name:"NotAllowedError"}), new RegExp(method + " permission", "i"));
    assert.match(printerError(method, Error("cancelled")), /selected/);
  }
  assert.match(printerError("usb", Error("No bulk OUT endpoint the browser can access")), /endpoint/);
  assert.match(printerError("bluetooth", Error("No writable Bluetooth characteristic found")), /BLE/);
});
