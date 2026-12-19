import { useLayoutEffect, useRef, useState } from "react";
import Walkthrough, { useWalkthrough } from "./Walkthrough.jsx";
import { confirmations, moduleGuides } from "../lib/moduleGuides.js";

// The module owns its forms. A tour may reveal a tab, but never invokes a
// create, save, delete, print or sync action on the user's behalf.
export default function ModuleWalkthrough({ moduleKey, isOpen, onClose, children, result, action, reveal, onStep }) {
  const guide = moduleGuides[moduleKey];
  const flow = useWalkthrough(guide);
  useLayoutEffect(() => { onStep?.(flow.id); }, [flow.id, onStep]);
  const previousAction = useRef(action);
  useLayoutEffect(() => {
    if (action && action !== previousAction.current && action.step === flow.id) {
      flow.signal(action.step, guide.steps[action.step].confirmation);
    }
    previousAction.current = action;
  }, [action, guide, flow]);

  const previous = useRef(result);
  useLayoutEffect(() => {
    if (result !== previous.current && confirmations[moduleKey]?.[flow.id]?.includes(result)) {
      flow.signal(flow.id, result);
    }
    previous.current = result;
  }, [result, moduleKey, flow]);

  const marker = useRef(null);
  const root = useRef(null);
  const [element, setElement] = useState(null);
  const [blocked, setBlocked] = useState(false);
  const step = guide.steps[flow.id];
  const selector = (flow.notice && step?.completedSelector) || step?.selector;
  const target = element && element.step === step ? element.node : null;
  const open = useRef(onClose);
  const navigate = useRef(reveal);
  open.current = onClose;
  navigate.current = reveal;

  useLayoutEffect(() => {
    if (!isOpen) return;
    flow.pause();
    flow.setMenu("home");
    open.current();
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!step) return;
    const page = marker.current.closest(".modulePage, .dailyOpsWorkspaceShell");
    root.current = page;
    if (step.view) navigate.current?.(step.view);
    function locate() {
      const visible = selector => [...page.querySelectorAll(selector)].find(el => el.getClientRects().length);
      setBlocked(Boolean(visible('dialog[open], [role="dialog"], [aria-modal="true"]')));
      const node = visible(selector);
      setElement(old => old?.step === step && old.node === node ? old : { step, node });
    }
    locate();
    const observer = new MutationObserver(locate);
    observer.observe(page, { subtree:true, childList:true, attributes:true, attributeFilter:["hidden","open","class"] });
    window.addEventListener("resize", locate);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", locate);
    };
  }, [step, selector]);

  return <>
    <span ref={marker} hidden />
    <Walkthrough flow={flow} reference={children} root={root} view={step?.view}
      suspended={!!step && blocked}
      step={step && { ...step, element: target || root.current?.querySelector(".moduleShortcuts, .farmhubModuleHero"),
        text: target ? step.text : step.fallback || "Return to the section for this step, or use Next to continue. " + step.text }} />
  </>;
}
